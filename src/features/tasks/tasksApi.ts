import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type {
  Task,
  TaskPriority,
  TaskStatus,
  SortField,
  SortDirection,
} from "@/types";

export type ListArgs = {
  status?: TaskStatus | "all";
  priority?: TaskPriority | "all";
  search?: string;
  sortBy?: SortField | "position";
  sortDir?: SortDirection;
};

export const tasksApi = createApi({
  reducerPath: "tasksApi",
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  tagTypes: ["Task"],
  endpoints: (builder) => ({
    listTasks: builder.query<Task[], ListArgs>({
      query: (params) => ({ url: "/tasks", params }),
      providesTags: (result) => [
        { type: "Task", id: "LIST" },
        ...(result ?? []).map((task) => ({
          type: "Task" as const,
          id: task.id,
        })),
      ],
    }),
    createTask: builder.mutation<Task, Partial<Task>>({
      query: (body) => ({ url: "/tasks", method: "POST", body }),
      invalidatesTags: [{ type: "Task", id: "LIST" }],
    }),
    updateTask: builder.mutation<
      Task,
      { id: string } & Partial<Task> & { destinationIndex?: number }
    >({
      query: ({ id, ...body }) => ({
        url: `/tasks/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Task", id: "LIST" },
        { type: "Task", id },
      ],
      async onQueryStarted(
        { id, priority, destinationIndex },
        { dispatch, queryFulfilled },
      ) {
        if (priority === undefined || destinationIndex === undefined) return;

        const patch = dispatch(
          tasksApi.util.updateQueryData("listTasks", {}, (draft) => {
            const movedTask = draft.find((task) => task.id === id);
            if (!movedTask || movedTask.priority === priority) return;

            draft.forEach((task) => {
              if (
                task.priority === priority &&
                task.position >= destinationIndex
              ) {
                task.position += 1;
              }
            });
            movedTask.priority = priority;
            movedTask.position = destinationIndex;
            draft.sort(
              (a, b) =>
                a.position - b.position ||
                a.createdAt.localeCompare(b.createdAt),
            );
          }),
        );

        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
    deleteTask: builder.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/tasks/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Task", id: "LIST" }],
    }),
    bulkUpdate: builder.mutation<
      Task[],
      { ids: string[]; patch: { status?: TaskStatus; priority?: TaskPriority } }
    >({
      query: (body) => ({ url: "/tasks/bulk", method: "PATCH", body }),
      invalidatesTags: [{ type: "Task", id: "LIST" }],
    }),
    bulkDelete: builder.mutation<{ ok: true }, string[]>({
      query: (ids) => ({
        url: "/tasks/bulk",
        method: "DELETE",
        body: { ids },
      }),
      invalidatesTags: [{ type: "Task", id: "LIST" }],
    }),
    reorderTasks: builder.mutation<
      { ok: true },
      { priority: TaskPriority; orderedIds: string[] }
    >({
      query: (body) => ({ url: "/tasks/reorder", method: "PATCH", body }),
      invalidatesTags: [{ type: "Task", id: "LIST" }],
      async onQueryStarted({ orderedIds }, { dispatch, getState, queryFulfilled }) {
        const patches = tasksApi.util
          .selectCachedArgsForQuery(getState(), "listTasks")
          .map((args) =>
            dispatch(
              tasksApi.util.updateQueryData("listTasks", args, (draft) => {
                orderedIds.forEach((id, position) => {
                  const task = draft.find((item) => item.id === id);
                  if (task) task.position = position;
                });
              }),
            ),
          );
        try {
          await queryFulfilled;
        } catch {
          patches.forEach((patch) => patch.undo());
        }
      },
    }),
  }),
});

export const {
  useListTasksQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
  useBulkUpdateMutation,
  useBulkDeleteMutation,
  useReorderTasksMutation,
} = tasksApi;
