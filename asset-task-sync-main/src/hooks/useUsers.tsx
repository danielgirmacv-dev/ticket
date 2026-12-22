import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import laravelClient, { Location, Profile } from '@/integrations/laravel/client';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-error';

export type AppRole = 'super_admin' | 'admin' | 'technician' | 'requester';

export interface UserWithRole {
  id: string; // Profile ID
  user_id: number;
  name: string;
  email: string;
  avatar_url: string | null;
  department: string | null;
  support_category?: string | null;
  location_id?: string | null;
  location?: Location | null;
  created_at: string;
  role: AppRole;
  status?: 'pending' | 'active' | 'rejected';
  active_assigned_tickets_count?: number;
  total_assigned_tickets_count?: number;
}

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: async (): Promise<UserWithRole[]> => {
      const response = await laravelClient.get('/profiles');
      const profiles = response.data;

      return profiles.map((profile: Profile & { active_assigned_tickets_count?: number; total_assigned_tickets_count?: number }) => {
        const role = profile.user?.roles?.[0]?.name as AppRole || 'requester';
        return {
          id: profile.id,
          user_id: profile.user_id,
          name: profile.name,
          email: profile.email,
          avatar_url: profile.avatar_url,
          department: profile.department,
          support_category: profile.support_category || null,
          location_id: profile.location_id,
          location: profile.location,
          created_at: profile.created_at,
          role: role,
          status: profile.user?.status || 'active',
          active_assigned_tickets_count: profile.active_assigned_tickets_count ?? 0,
          total_assigned_tickets_count: profile.total_assigned_tickets_count ?? 0,
        };
      });
    }
  });
}

interface CreateUserData {
  email: string;
  password: string;
  name: string;
  role: AppRole;
  department?: string;
  phone?: string;
  location_id?: string;
  support_category?: string;
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateUserData) => {
      const response = await laravelClient.post('/users', {
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role,
        department: data.department || undefined,
        phone: data.phone || undefined,
        location_id: data.location_id || undefined,
        support_category: data.support_category || undefined,
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User created successfully');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Failed to create user'));
    }
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      await laravelClient.patch(`/profiles/${userId}/role`, {
        role
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User role updated');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Failed to update user role'));
    }
  });
}

interface AdminResetPasswordData {
  userId: number | string;
  password: string;
  notifyUser?: boolean;
}

export function useAdminResetPassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, password, notifyUser = true }: AdminResetPasswordData) => {
      const response = await laravelClient.post(`/users/${userId}/reset-password`, {
        password,
        notify_user: notifyUser,
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(data?.message || 'Password updated and user notified successfully');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Failed to update user password'));
    }
  });
}

export interface TechnicianAssignmentInput {
  profile_id: string;
  support_category: 'it_support' | 'sap' | 'general' | null;
  promote_to_technician?: boolean;
}

export function useDistributeTechnicians() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignments: TechnicianAssignmentInput[]) => {
      const response = await laravelClient.post('/profiles/distribute-technicians', {
        assignments,
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(data?.message || 'Technicians distributed successfully');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Failed to distribute technicians'));
    },
  });
}

