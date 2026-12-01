import { useState } from 'react';
import { usePermission } from '../../hooks/usePermission';
import { P } from '../../constants/permissions';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { FormField } from '../common/FormField';
import { employeeApi } from '../../api/employeeApi';
import { masterDataApi } from '../../api/masterDataApi';
import { queryKeys } from '../../constants/queryKeys';
import { ROLE_LABELS } from '../../constants/roles';

export function EmployeeEditModal({ employee, onClose }) {
  const { can } = usePermission();
  const fullManagement = can(P.EMPLOYEE_MANAGE);
  const client = useQueryClient();
  const [values, setValues] = useState({
    fullName: employee.fullName || employee.name || '', email: employee.email || '',
    phone: employee.phone || '', designation: employee.designation || '',
    role: employee.role, departmentId: employee.departmentId ?? '', managerId: employee.managerId ?? '',
  });
  const options = useQuery({ queryKey: ['employee-edit-options'], queryFn: employeeApi.options, enabled: fullManagement });
  const departments = useQuery({ queryKey: ['master', 'departments'], queryFn: () => masterDataApi.list('departments') });
  const save = useMutation({
    mutationFn: () => employeeApi.update(employee.id, {
      fullName: values.fullName, email: values.email, phone: values.phone, designation: values.designation,
      departmentId: values.departmentId === '' ? null : Number(values.departmentId),
      ...(fullManagement ? { role: values.role, managerId: values.managerId === '' ? null : Number(values.managerId) } : {}),
    }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.employees.all }),
        client.invalidateQueries({ queryKey: ['dashboard'] }),
        client.invalidateQueries({ queryKey: ['employee-edit-options'] }),
      ]);
      onClose();
    },
  });
  const field = (key) => ({ value: values[key], onChange: event => setValues(current => ({ ...current, [key]: event.target.value })) });
  const managers = (options.data || []).filter(row => String(row.id) !== String(employee.id) && ['SUPER_ADMIN', 'ADMIN', 'TEAM_LEADER'].includes(row.role));
  return <Modal open onClose={() => !save.isPending && onClose()} title="Edit employee">
    <form className="stack" onSubmit={event => { event.preventDefault(); save.mutate(); }}>
      <FormField label="Full name" required><Input required maxLength={150} {...field('fullName')} /></FormField>
      <FormField label="Email" required><Input type="email" required maxLength={255} {...field('email')} /></FormField>
      <FormField label="Phone"><Input maxLength={20} {...field('phone')} /></FormField>
      <FormField label="Designation"><Input maxLength={100} {...field('designation')} /></FormField>
      {fullManagement && <FormField label="Role"><Select {...field('role')} options={['ADMIN', 'TEAM_LEADER', 'EMPLOYEE', 'QA_AUDITOR'].map(value => ({ value, label: ROLE_LABELS[value] }))} /></FormField>}
      <FormField label="Department"><Select {...field('departmentId')} placeholder="No department" options={(departments.data || []).filter(row => row.active || String(row.id) === String(values.departmentId)).map(row => ({ value: row.id, label: row.name }))} /></FormField>
      {fullManagement && <FormField label="Manager"><Select {...field('managerId')} placeholder="No manager" options={managers.map(row => ({ value: row.id, label: row.name }))} /></FormField>}
      {(options.error || departments.error || save.error) && <p role="alert" className="text-danger">{(save.error || options.error || departments.error).message}</p>}
      <div className="row"><Button type="button" variant="secondary" disabled={save.isPending} onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={(fullManagement && (options.isPending || options.isError)) || departments.isPending || departments.isError}>Save employee</Button></div>
    </form>
  </Modal>;
}
