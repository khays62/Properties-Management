import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { PageHeader } from "../../../components/data/PageHeader";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { DateField } from "../../../components/form/DateField";
import { Input } from "../../../components/ui/Input";
import { useAuth } from "../../../hooks/useAuth";
import { getApiErrorMessage } from "../../../services/apiError";
import { toastService } from "../../../services/toastService";
import {
  useCurrentProfile,
  useUpdateCurrentProfile,
} from "../hooks/useProfile";
import type { CurrentProfile } from "../types/profile";

const profileSchema = z.object({
  first_name: z.string().trim().max(150, "Use 150 characters or fewer."),
  last_name: z.string().trim().max(150, "Use 150 characters or fewer."),
  phone_number: z.string().trim().max(32, "Use 32 characters or fewer."),
  address: z.string().trim().max(255, "Use 255 characters or fewer."),
  city: z.string().trim().max(100, "Use 100 characters or fewer."),
  country: z.string().trim().max(100, "Use 100 characters or fewer."),
  date_of_birth: z.string(),
  emergency_contact: z
    .string()
    .trim()
    .max(255, "Use 255 characters or fewer."),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

function toFormValues(profile: CurrentProfile): ProfileFormValues {
  return {
    first_name: profile.first_name,
    last_name: profile.last_name,
    phone_number: profile.phone_number,
    address: profile.address,
    city: profile.city,
    country: profile.country,
    date_of_birth: profile.date_of_birth ?? "",
    emergency_contact: profile.emergency_contact,
  };
}

export function ProfilePage() {
  const { fetchCurrentUser } = useAuth();
  const profileQuery = useCurrentProfile();
  const updateMutation = useUpdateCurrentProfile();
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      phone_number: "",
      address: "",
      city: "",
      country: "",
      date_of_birth: "",
      emergency_contact: "",
    },
  });

  useEffect(() => {
    if (profileQuery.data) reset(toFormValues(profileQuery.data));
  }, [profileQuery.data, reset]);

  const submit = handleSubmit(async (values) => {
    setSubmissionError(null);
    try {
      await updateMutation.mutateAsync({
        ...values,
        date_of_birth: values.date_of_birth || null,
      });
      await fetchCurrentUser();
      toastService.success("Profile updated.");
    } catch (error) {
      const message = getApiErrorMessage(error);
      setSubmissionError(message);
      toastService.error(message);
    }
  });

  return (
    <div className="space-y-6 py-6">
      <PageHeader
        title="My profile"
        subtitle="Manage your personal and contact information."
      />
      {profileQuery.isLoading ? (
        <LoadingState
          label="Loading your profile"
          message="Loading your account details…"
        />
      ) : profileQuery.isError ? (
        <ErrorState
          title="Unable to load your profile"
          description={getApiErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : profileQuery.data ? (
        <form onSubmit={(event) => void submit(event)} className="space-y-5">
          {submissionError && (
            <p
              role="alert"
              className="rounded-md border border-danger-subtle bg-danger-subtle p-3 text-sm text-danger"
            >
              {submissionError}
            </p>
          )}
          <Card className="space-y-5 p-5">
            <div>
              <h2 className="text-base font-semibold text-text-primary">
                Account information
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Your email and role identify your sign-in account.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Email" value={profileQuery.data.email} readOnly />
              <Input
                label="Business role"
                value={
                  profileQuery.data.role
                    ?.toLowerCase()
                    .replace(/(^| )\w/g, (letter) => letter.toUpperCase())
                    .replace(/_/g, " ") ?? "System administrator"
                }
                readOnly
              />
              <Input
                label="First name"
                autoComplete="given-name"
                error={errors.first_name?.message}
                {...register("first_name")}
              />
              <Input
                label="Last name"
                autoComplete="family-name"
                error={errors.last_name?.message}
                {...register("last_name")}
              />
              <Input
                label="Phone number"
                type="tel"
                autoComplete="tel"
                error={errors.phone_number?.message}
                {...register("phone_number")}
              />
            </div>
          </Card>
          <Card className="space-y-5 p-5">
            <div>
              <h2 className="text-base font-semibold text-text-primary">
                Contact details
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Add an address and emergency contact for your account.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Street address"
                autoComplete="street-address"
                error={errors.address?.message}
                {...register("address")}
              />
              <Input
                label="City"
                autoComplete="address-level2"
                error={errors.city?.message}
                {...register("city")}
              />
              <Input
                label="Country"
                autoComplete="country-name"
                error={errors.country?.message}
                {...register("country")}
              />
              <DateField
                label="Date of birth"
                autoComplete="bday"
                error={errors.date_of_birth?.message}
                {...register("date_of_birth")}
              />
              <Input
                label="Emergency contact"
                error={errors.emergency_contact?.message}
                {...register("emergency_contact")}
              />
            </div>
          </Card>
          <div className="flex justify-end">
            <Button
              type="submit"
              isLoading={isSubmitting || updateMutation.isPending}
            >
              Save profile
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
