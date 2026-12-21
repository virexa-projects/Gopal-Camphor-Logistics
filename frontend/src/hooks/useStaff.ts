import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getStaffList,
  createStaff,
  updateStaff,
  resetStaffPassword,
  resetStaffPhone,
  deleteStaff,
  uploadStaffPhoto,
  type CreateStaffPayload,
  type UpdateStaffPayload,
} from "@/lib/staff-api";

export const STAFF_QUERY_KEY = ["staff"] as const;

/**
 * Hook to fetch paginated and filtered staff list via TanStack Query.
 */
export function useStaffListQuery(params: {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: string;
} = {}) {
  return useQuery({
    queryKey: [...STAFF_QUERY_KEY, params],
    queryFn: () => getStaffList(params),
    staleTime: 1000 * 60, // 1 minute fresh cache
    placeholderData: keepPreviousData,
  });
}

/**
 * Hook to create a new staff member.
 */
export function useCreateStaffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStaffPayload) => createStaff(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

/**
 * Hook to update staff details.
 */
export function useUpdateStaffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateStaffPayload }) =>
      updateStaff(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

/**
 * Hook to reset a staff member's password.
 */
export function useResetStaffPasswordMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      resetStaffPassword(id, { password }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

/**
 * Hook to reset/update a staff member's phone number.
 */
export function useResetStaffPhoneMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, phone }: { id: string; phone: string }) =>
      resetStaffPhone(id, { phone }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

/**
 * Hook to delete a staff member.
 */
export function useDeleteStaffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteStaff(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

/**
 * Hook to upload staff profile photo via Multer (Rule 7: TanStack Query).
 */
export function useUploadStaffPhotoMutation() {
  return useMutation({
    mutationFn: (file: File) => uploadStaffPhoto(file),
  });
}

