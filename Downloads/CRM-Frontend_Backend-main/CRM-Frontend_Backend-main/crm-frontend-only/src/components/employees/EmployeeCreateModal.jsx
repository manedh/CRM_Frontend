import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button } from '../common/Button';
import { FormField } from '../common/FormField';
import { Input } from '../common/Input';
import { Loader } from '../common/Loader';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import { employeeApi } from '../../api/employeeApi';
import { masterDataApi } from '../../api/masterDataApi';
import { queryKeys } from '../../constants/queryKeys';
import { ROLE_LABELS } from '../../constants/roles';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

const usernamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{2,99}$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{12,128}$/;
const schema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(150, 'Use 150 characters or fewer'),
  username: z.string().trim().regex(usernamePattern, 'Use 3–100 letters, numbers, dots, underscores or hyphens'),
  email: z.string().trim().email('Enter a valid email address').max(255, 'Use 255 characters or fewer'),
  temporaryPassword: z.string().regex(passwordPattern, 'Use 12–128 characters with upper and lowercase letters, a number and a symbol'),
  role: z.string().min(1, 'Choose a role'),
  departmentId: z.string().optional(),
  phone: z.string().refine((value) => !value.trim() || /^[+()0-9 .-]{7,20}$/.test(value.trim()), 'Enter a valid phone number'),
  designation: z.string().max(100, 'Use 100 characters or fewer'),
  joiningDate: z.string(),
  active: z.enum(['true', 'false']),
});

const defaults = {
  fullName: '', username: '', email: '', temporaryPassword: '', role: '', departmentId: '',
  phone: '', designation: '', joiningDate: '', active: 'true',
};

export function EmployeeCreateModal({ open, onClose, onCreated }) {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState('');
  const form = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  const rolesQuery = useQuery({
    queryKey: [...queryKeys.employees.options, 'creation-roles', user?.role],
    queryFn: employeeApi.creationRoles,
    enabled: open,
  });
  const departmentsQuery = useQuery({
    queryKey: queryKeys.master.type('departments'),
    queryFn: () => masterDataApi.list('departments'),
    enabled: open,
  });
  const createMutation = useMutation({ mutationFn: employeeApi.create });

  useEffect(() => {
    if (open) {
      form.reset(defaults);
      setFormError('');
    }
  }, [open, form]);

  const close = () => {
    if (!form.formState.isSubmitting) onClose();
  };

  const submit = form.handleSubmit(async (values) => {
    setFormError('');
    const payload = {
      fullName: values.fullName,
      username: values.username,
      email: values.email,
      temporaryPassword: values.temporaryPassword,
      role: values.role,
      departmentId: values.departmentId ? Number(values.departmentId) : null,
      phone: values.phone.trim() || null,
      designation: values.designation.trim() || null,
      joiningDate: values.joiningDate || null,
      active: values.active === 'true',
    };
    try {
      const created = await createMutation.mutateAsync(payload);
      await queryClient.invalidateQueries({ queryKey: queryKeys.employees.all });
      toast.success(`Employee account created with ID ${created?.employeeCode || 'assigned'}`);
      onCreated();
    } catch (error) {
      (error.fieldErrors || []).forEach(({ field, message }) => {
        if (field && field in defaults) form.setError(field, { message });
      });
      setFormError(error.message || 'Employee could not be created. Please try again.');
      toast.error(error.message || 'Employee could not be created.');
    }
  });

  const roleOptions = (rolesQuery.data || []).map((role) => ({ value: role, label: ROLE_LABELS[role] || role }));
  const departmentOptions = (departmentsQuery.data || [])
    .filter((department) => department.active !== false)
    .map((department) => ({ value: String(department.id), label: `${department.name} (${department.code})` }));
  const optionsLoading = rolesQuery.isLoading || departmentsQuery.isLoading;
  const cannotSubmit = rolesQuery.isError || !roleOptions.length;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add Employee"
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={close} disabled={form.formState.isSubmitting}>Cancel</Button>
          <Button type="submit" form="employee-create-form" loading={form.formState.isSubmitting} disabled={cannotSubmit || optionsLoading}>
            Create employee
          </Button>
        </>
      )}
    >
      {optionsLoading && <div className="state"><Loader label="Loading roles and departments…" /></div>}
      {rolesQuery.isError && (
        <div className="state error" role="alert">
          Could not load available roles. {rolesQuery.error?.message || ''}
          <Button variant="secondary" size="sm" onClick={() => rolesQuery.refetch()}>Retry</Button>
        </div>
      )}
      {departmentsQuery.isError && (
        <div className="state error" role="alert">
          Departments could not be loaded. You can retry or create this employee without a department.
          <Button variant="secondary" size="sm" onClick={() => departmentsQuery.refetch()}>Retry</Button>
        </div>
      )}
      {!optionsLoading && !rolesQuery.isError && !roleOptions.length && (
        <div className="state error" role="alert">No employee roles are configured for your account.</div>
      )}
      <form id="employee-create-form" onSubmit={submit} noValidate>
        <div className="form-grid">
          <FormField label="Full name" required error={form.formState.errors.fullName}>
            <Input autoComplete="name" invalid={Boolean(form.formState.errors.fullName)} {...form.register('fullName')} />
          </FormField>
          <FormField label="Username" required error={form.formState.errors.username}>
            <Input autoComplete="off" invalid={Boolean(form.formState.errors.username)} {...form.register('username')} />
          </FormField>
          <FormField label="Email" required error={form.formState.errors.email}>
            <Input type="email" autoComplete="email" invalid={Boolean(form.formState.errors.email)} {...form.register('email')} />
          </FormField>
          <FormField label="Temporary password" required error={form.formState.errors.temporaryPassword} className="full">
            <Input type="password" autoComplete="new-password" invalid={Boolean(form.formState.errors.temporaryPassword)} {...form.register('temporaryPassword')} />
            <span className="cell-sub">12–128 characters with upper and lowercase letters, a number and a symbol.</span>
          </FormField>
          <FormField label="Role" required error={form.formState.errors.role}>
            <Select placeholder="Choose a role" options={roleOptions} invalid={Boolean(form.formState.errors.role)} {...form.register('role')} />
          </FormField>
          <FormField label="Department" error={form.formState.errors.departmentId}>
            <Select placeholder="No department" options={departmentOptions} {...form.register('departmentId')} />
          </FormField>
          <FormField label="Designation" error={form.formState.errors.designation}>
            <Input invalid={Boolean(form.formState.errors.designation)} {...form.register('designation')} />
          </FormField>
          <FormField label="Phone" error={form.formState.errors.phone}>
            <Input type="tel" autoComplete="tel" invalid={Boolean(form.formState.errors.phone)} {...form.register('phone')} />
          </FormField>
          <FormField label="Joining date" error={form.formState.errors.joiningDate}>
            <Input type="date" invalid={Boolean(form.formState.errors.joiningDate)} {...form.register('joiningDate')} />
          </FormField>
          <FormField label="Account status" required error={form.formState.errors.active}>
            <Select options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]} {...form.register('active')} />
          </FormField>
        </div>
        {formError && <div className="badge tone-danger" role="alert" style={{ height: 'auto', marginTop: 16, padding: 10 }}>{formError}</div>}
      </form>
    </Modal>
  );
}
