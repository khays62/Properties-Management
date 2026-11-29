import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormModal } from "../../../components/overlays/FormModal";
import { EmptyState } from "../../../components/feedback/EmptyState";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { EntitySelector, NotesField } from "../../../components/form";
import { Input } from "../../../components/ui/Input";
import { useAuth } from "../../../hooks/useAuth";
import { getMaintenanceErrorMessage } from "../api/maintenance.api";
import { useMaintenanceManagerOptions } from "../hooks/useMaintenance";
import type {
  MaintenanceAssignmentInput,
  MaintenanceTicket,
} from "../types/maintenance";

const schema = z.object({
  assigned_to: z.string().uuid("Select a valid Property Manager."),
  notes: z.string(),
});

type FormValues = z.infer<typeof schema>;

export interface MaintenanceAssignmentModalProps {
  ticket: MaintenanceTicket | null;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (values: MaintenanceAssignmentInput) => Promise<unknown>;
  onSaved?: () => void;
}

export function MaintenanceAssignmentModal({
  isSaving = false,
  onClose,
  onSave,
  onSaved,
  ticket,
}: MaintenanceAssignmentModalProps) {
  const { user } = useAuth();
  const isPropertyManager = user?.role === "PROPERTY_MANAGER";
  const managersQuery = useMaintenanceManagerOptions(
    ticket?.id ?? "",
    Boolean(ticket) && !isPropertyManager,
  );
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { assigned_to: "", notes: "" },
  });

  useEffect(() => {
    if (ticket) {
      reset({
        assigned_to: isPropertyManager ? user?.id ?? "" : "",
        notes: "",
      });
    }
  }, [isPropertyManager, reset, ticket, user?.id]);

  function close() {
    setSubmissionError(null);
    onClose();
  }

  const submit = handleSubmit(async (values) => {
    setSubmissionError(null);
    try {
      await onSave(values);
      onSaved?.();
      close();
    } catch (error) {
      setSubmissionError(getMaintenanceErrorMessage(error));
    }
  });

  return (
    <FormModal
      open={Boolean(ticket)}
      title="Assign maintenance ticket"
      description={
        ticket
          ? `Choose a Property Manager assigned to ${ticket.property_name ?? "this property"}.`
          : undefined
      }
      onClose={close}
      onSubmit={(event) => void submit(event)}
      submitLabel="Assign ticket"
      isSubmitting={isSaving || isSubmitting}
      isSubmitDisabled={
        !isPropertyManager &&
        (managersQuery.isLoading ||
          managersQuery.isError ||
          !managersQuery.data?.length)
      }
      error={submissionError}
    >
      {isPropertyManager ? (
        <Input
          label="Assigned property manager"
          value={
            [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
            user?.email ||
            ""
          }
          readOnly
          helperText="This ticket will be assigned to your account."
        />
      ) : (
        managersQuery.isLoading ? (
          <LoadingState
            label="Loading assigned managers"
            message="Finding Property Managers assigned to this property..."
          />
        ) : managersQuery.isError ? (
          <ErrorState
            title="Unable to load assigned managers"
            description={getMaintenanceErrorMessage(managersQuery.error)}
            onRetry={() => void managersQuery.refetch()}
          />
        ) : managersQuery.data?.length ? (
          <EntitySelector
            label="Property manager"
            placeholder="Select an assigned manager"
            required
            options={managersQuery.data.map((manager) => ({
              value: manager.id,
              label:
                manager.full_name === manager.email
                  ? manager.email
                  : `${manager.full_name} · ${manager.email}`,
            }))}
            error={errors.assigned_to?.message}
            {...register("assigned_to")}
          />
        ) : (
          <EmptyState
            title="No managers assigned to this property"
            description="Assign an active Property Manager to this property before assigning its maintenance tickets."
          />
        )
      )}
      <NotesField
        label="Assignment notes"
        helperText="Optional: add access details, priority instructions, or next steps. For example, ask the manager to call the tenant before visiting."
        {...register("notes")}
      />
      {isPropertyManager && (
        <input
          type="hidden"
          {...register("assigned_to")}
          value={user?.id ?? ""}
        />
      )}
    </FormModal>
  );
}
