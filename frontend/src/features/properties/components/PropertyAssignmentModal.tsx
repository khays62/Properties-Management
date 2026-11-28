import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert } from "../../../components/feedback/Alert";
import { FormModal } from "../../../components/overlays";
import { EntitySelector } from "../../../components/form/EntitySelector";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { EmptyState } from "../../../components/feedback/EmptyState";
import { toastService } from "../../../services/toastService";
import { getPropertyErrorMessage } from "../api/properties.api";
import {
  useAssignPropertyManager,
  usePropertyManagerOptions,
} from "../hooks/useProperties";
import type { Property } from "../types/property";

const assignmentSchema = z.object({
  manager_email: z.string().trim().email("Enter a valid manager email address."),
});

type AssignmentFormValues = z.infer<typeof assignmentSchema>;

export interface PropertyAssignmentModalProps {
  property: Property | null;
  onClose: () => void;
  onAssigned?: () => void;
}

export function PropertyAssignmentModal({
  onAssigned,
  onClose,
  property,
}: PropertyAssignmentModalProps) {
  const assignMutation = useAssignPropertyManager();
  const managersQuery = usePropertyManagerOptions(property !== null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: { manager_email: "" },
  });

  useEffect(() => {
    if (!property) return;
    reset({ manager_email: "" });
  }, [property, reset]);

  function closeModal() {
    onClose();
  }

  const submit = handleSubmit(async ({ manager_email }) => {
    if (!property) return;
    try {
      await assignMutation.mutateAsync({
        propertyId: property.id,
        managerEmail: manager_email,
      });
      onAssigned?.();
      closeModal();
    } catch (error) {
      toastService.error(getPropertyErrorMessage(error));
    }
  }, () => {
    toastService.error("Enter a valid manager email address.");
  });

  return (
    <FormModal
      open={property !== null}
      title="Assign property manager"
      description={
        property
          ? `Assign an active property manager to ${property.name}.`
          : undefined
      }
      onClose={closeModal}
      onSubmit={(event) => void submit(event)}
      submitLabel="Assign manager"
      isSubmitting={isSubmitting || assignMutation.isPending}
    >
      {property && (
        <div className="space-y-4">
          <Alert variant="info">
            Choose an active Property Manager. Managers who are not yet on your
            team can also be added by assigning them here.
          </Alert>
          {managersQuery.isLoading ? (
            <LoadingState
              label="Loading Property Managers"
              message="Finding active Property Manager accounts…"
            />
          ) : managersQuery.isError ? (
            <ErrorState
              title="Unable to load Property Managers"
              description={getPropertyErrorMessage(managersQuery.error)}
              onRetry={() => void managersQuery.refetch()}
            />
          ) : managersQuery.data?.length ? (
            <EntitySelector
              label="Property manager"
              placeholder="Select a manager"
              required
              options={managersQuery.data.map((manager) => ({
                value: manager.email,
                label:
                  manager.full_name === manager.email
                    ? manager.email
                    : `${manager.full_name} · ${manager.email}`,
              }))}
              error={errors.manager_email?.message}
              {...register("manager_email")}
            />
          ) : (
            <EmptyState
              title="No active Property Managers"
              description="Invite a Property Manager and activate their account before assigning them to this property."
            />
          )}
        </div>
      )}
    </FormModal>
  );
}
