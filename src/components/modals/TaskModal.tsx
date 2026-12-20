"use client";

import React, { useState, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronDown, Trash2 } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { closeTaskModal } from "@/features/ui/uiSlice";
import {
  useCreateTaskMutation,
  useListTasksQuery,
  useUpdateTaskMutation,
} from "@/features/tasks/tasksApi";
import { TaskStatus, TaskPriority } from "@/types";

const TaskModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.ui.isTaskModalOpen);
  const editingTaskId = useAppSelector((state) => state.ui.editingTaskId);
  const { data: tasks = [] } = useListTasksQuery({});
  const [createTask, createState] = useCreateTaskMutation();
  const [updateTask, updateState] = useUpdateTaskMutation();
  const isSubmitting = createState.isLoading || updateState.isLoading;

  const taskToEdit = editingTaskId
    ? tasks.find((task) => task.id === editingTaskId)
    : null;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("not started");
  const [priority, setPriority] = useState<TaskPriority>("none");
  const [customFields, setCustomFields] = useState<Record<string, string>>({});

  const [showCustomFields, setShowCustomFields] = useState(false);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldValue, setNewFieldValue] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSubmitError(null);
      if (taskToEdit) {
        setTitle(taskToEdit.title);
        setDescription(taskToEdit.description);
        setStatus(taskToEdit.status);
        setPriority(taskToEdit.priority);
        setCustomFields(taskToEdit.customFields as Record<string, string>);
        setShowCustomFields(Object.keys(taskToEdit.customFields).length > 0);
      } else {
        setTitle("");
        setDescription("");
        setStatus("not started");
        setPriority("none");
        setCustomFields({});
        setShowCustomFields(false);
      }
    }
  }, [isOpen, taskToEdit]);

  const handleClose = () => {
    dispatch(closeTaskModal());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) return;

    setSubmitError(null);
    const mutation = taskToEdit
      ? updateTask({
          id: taskToEdit.id,
          title,
          description,
          status,
          priority,
          customFields,
        })
      : createTask({ title, description, status, priority, customFields });

    void mutation
      .unwrap()
      .then(handleClose)
      .catch((error: unknown) => {
        const apiMessage =
          typeof error === "object" &&
          error !== null &&
          "data" in error &&
          typeof error.data === "object" &&
          error.data !== null &&
          "error" in error.data &&
          typeof error.data.error === "string"
            ? error.data.error
            : null;
        setSubmitError(
          apiMessage ??
            "Could not save the task. Check your connection and database configuration, then try again.",
        );
      });
  };

  const handleAddCustomField = () => {
    if (newFieldName.trim() && newFieldValue.trim()) {
      setCustomFields((prev) => ({
        ...prev,
        [newFieldName.trim()]: newFieldValue.trim(),
      }));
      setNewFieldName("");
      setNewFieldValue("");
    }
  };

  const handleRemoveCustomField = (fieldName: string) => {
    setCustomFields((prev) => {
      const updated = { ...prev };
      delete updated[fieldName];
      return updated;
    });
  };

  const toggleCustomFields = () => {
    setShowCustomFields(!showCustomFields);
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black bg-opacity-50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto z-50 focus:outline-none">
          <Dialog.Title className="text-xl font-bold mb-4">
            {taskToEdit ? "Edit Task" : "Create New Task"}
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            {taskToEdit
              ? "Edit the selected task's details and custom fields."
              : "Create a new task with title, description, status, priority, and optional custom fields."}
          </Dialog.Description>

          <form onSubmit={handleSubmit}>
            {submitError && (
              <p role="alert" className="mb-4 text-sm text-red-600">
                {submitError}
              </p>
            )}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="not started">Not Started</option>
                  <option value="in progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="none">None</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div className="mb-4 border rounded-md overflow-hidden">
              <button
                type="button"
                onClick={toggleCustomFields}
                className="w-full px-4 py-2 bg-gray-50 text-left flex justify-between items-center focus:outline-none"
              >
                <span className="font-medium text-gray-700">
                  Custom Fields{" "}
                  {Object.keys(customFields).length > 0 &&
                    `(${Object.keys(customFields).length})`}
                </span>
                <ChevronDown
                  className={`h-5 w-5 transition-transform ${
                    showCustomFields ? "transform rotate-180" : ""
                  }`}
                />
              </button>

              {showCustomFields && (
                <div className="p-4 border-t">
                  {Object.entries(customFields).length > 0 && (
                    <div className="mb-4 bg-gray-50 rounded-md p-3">
                      {Object.entries(customFields).map(([name, value]) => (
                        <div
                          key={name}
                          className="flex items-center justify-between py-2 border-b last:border-b-0"
                        >
                          <div className="flex flex-col mr-2 overflow-hidden">
                            <span className="font-medium text-sm text-gray-800">
                              {name}
                            </span>
                            <span className="text-gray-600 truncate">
                              {value}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomField(name)}
                            className="text-red-600 hover:text-red-800 text-sm px-2 py-1 flex-shrink-0"
                            title="Remove field"
                            aria-label="Remove field"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3">
                    <div className="flex flex-col space-y-2">
                      <div className="w-full">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Field Name
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Due Date, Assigned To, URL"
                          value={newFieldName}
                          onChange={(e) => setNewFieldName(e.target.value)}
                          className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div className="w-full">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Field Value
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., 2023-12-31, John Doe, https://example.com"
                          value={newFieldValue}
                          onChange={(e) => setNewFieldValue(e.target.value)}
                          className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCustomField}
                      disabled={!newFieldName.trim() || !newFieldValue.trim()}
                      className={`mt-3 w-full px-4 py-2 rounded-md transition-colors ${
                        !newFieldName.trim() || !newFieldValue.trim()
                          ? "bg-blue-300 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                    >
                      Add Field
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="px-4 py-2 border rounded-md hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                {taskToEdit ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default TaskModal;
