
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Phone,
  CalendarPlus,
  ArrowRightLeft,
  UserPlus,
  FilePlus2,
} from 'lucide-react';

import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { FormField } from '../common/FormField';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { EmployeePicker } from '../employees/EmployeePicker';

import { useApiMutation } from '../../hooks/useApiMutation';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';

import { leadApi } from '../../api/leadApi';
import { callApi } from '../../api/callApi';
import { followUpApi } from '../../api/followUpApi';
import { applicationApi } from '../../api/applicationApi';
import { employeeApi } from '../../api/employeeApi';
import { masterDataApi } from '../../api/masterDataApi';

import { queryKeys } from '../../constants/queryKeys';
import { LEAD_STATUS } from '../../constants/leadStatuses';
import { CALL_OUTCOMES } from '../../constants/callOutcomes';
import { ROUTES } from '../../constants/routes';
import { P } from '../../constants/permissions';
import { toLocalDateTimeString } from '../../utils/formatDate';

const CLOSED = ['CONVERTED', 'LOST', 'DUPLICATE', 'CLOSED', 'CLOSED_WON', 'DISBURSED', 'APPROVED', 'NOT_INTERESTED'];

const futureOnly = (v) =>
  !v || new Date(v).getTime() > Date.now();

const toOptions = (items = []) =>
  items.map((x) => ({
    value: String(x.id ?? x.value ?? x.code),
    label: [
      x.fullName ??
      x.name ??
      x.label ??
      x.employeeCode ??
      'Unknown Employee',
      x.role,
      x.email ?? x.username,
    ].filter(Boolean).join(' · '),
  }));

// Refresh data after lead actions.
const REFRESH = [
  queryKeys.leads.all,
  queryKeys.calls.all,
  queryKeys.followups.all,
  queryKeys.applications.all,
  queryKeys.dashboard.all,
];

function useMaster(type) {
  return useQuery({
    queryKey: queryKeys.master.type(type),
    queryFn: () => masterDataApi.list(type),
    staleTime: 5 * 60_000,
  });
}

/* ---------- Shared Form Dialog ---------- */

function FormDialog({
  title,
  schema,
  defaults,
  onSubmit,
  onClose,
  submitLabel,
  children,
}) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const {
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = form;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
      onClose();
    } catch (e) {
      (e.fieldErrors || []).forEach((x) => {
        if (x.field) {
          setError(x.field, { message: x.message });
        }
      });
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>

          <Button onClick={submit} loading={isSubmitting}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="form-grid">{children(form)}</div>
    </Modal>
  );
}

/* ---------- Log Call ---------- */

const callSchema = z.object({
  outcome: z.string().min(1, 'Choose what happened on the call'),
  durationMin: z.coerce
    .number()
    .min(0, 'Duration cannot be negative')
    .max(600, 'Duration looks too long'),
  notes: z.string().max(1000, 'Notes are too long').optional(),
  nextFollowUpAt: z
    .string()
    .optional()
    .refine(futureOnly, 'Pick a time in the future'),
});

function CallDialog({ lead, onClose }) {
  const outcomes = useMaster('call-outcomes');

  const options = outcomes.data?.length
    ? toOptions(outcomes.data)
    : CALL_OUTCOMES;

  const save = useApiMutation(callApi.create, {
    invalidate: REFRESH,
    success: 'Call logged',
  });

  return (
    <FormDialog
      title={`Log call · ${lead.customerName}`}
      schema={callSchema}
      defaults={{
        outcome: '',
        durationMin: 0,
        notes: '',
        nextFollowUpAt: '',
      }}
      submitLabel="Save call"
      onClose={onClose}
      onSubmit={(v) =>
        save.mutateAsync({
          leadId: lead.id,
          callType: 'OUTBOUND',
          callStatus: 'COMPLETED',
          startedAt: toLocalDateTimeString(new Date()),
          durationSeconds: Math.round(v.durationMin * 60),
          outcome: v.outcome,
          notes: v.notes || undefined,
          nextFollowUpAt: toLocalDateTimeString(v.nextFollowUpAt),
        })
      }
    >
      {({ register, formState: { errors } }) => (
        <>
          <FormField
            label="Outcome"
            required
            error={errors.outcome}
          >
            <Select
              {...register('outcome')}
              options={options}
              placeholder="Select…"
              invalid={!!errors.outcome}
            />
          </FormField>

          <FormField
            label="Call length (minutes)"
            error={errors.durationMin}
          >
            <Input
              type="number"
              min="0"
              step="1"
              {...register('durationMin')}
            />
          </FormField>

          <FormField
            label="Notes"
            className="full"
            error={errors.notes}
          >
            <Input
              multiline
              rows={3}
              placeholder="What did the customer say? What did you promise?"
              {...register('notes')}
            />
          </FormField>

          <FormField
            label="Call again on"
            className="full"
            error={errors.nextFollowUpAt}
          >
            <Input
              type="datetime-local"
              {...register('nextFollowUpAt')}
            />
          </FormField>
        </>
      )}
    </FormDialog>
  );
}

/* ---------- Add Follow-up ---------- */

const followUpSchema = z.object({
  dueAt: z
    .string()
    .min(1, 'Choose when to follow up')
    .refine(futureOnly, 'Pick a time in the future'),
  assigneeId: z.string().optional(),
  note: z.string().max(500, 'Note is too long').optional(),
});

function FollowUpDialog({ lead, onClose }) {
  const { can } = usePermission();

  const canPick = can(P.LEAD_ASSIGN);

  const employees = useQuery({
    queryKey: queryKeys.employees.options,
    queryFn: employeeApi.options,
    enabled: canPick,
    staleTime: 5 * 60_000,
  });

  const save = useApiMutation(followUpApi.create, {
    invalidate: REFRESH,
    success: 'Follow-up added',
  });

  return (
    <FormDialog
      title={`Add follow-up · ${lead.customerName}`}
      schema={followUpSchema}
      defaults={{
        dueAt: '',
        assigneeId: String(lead.owner?.id || ''),
        note: '',
      }}
      submitLabel="Add follow-up"
      onClose={onClose}
      onSubmit={(v) =>
        save.mutateAsync({
          leadId: lead.id,
          dueAt: toLocalDateTimeString(v.dueAt),
          assigneeId: canPick && v.assigneeId ? Number(v.assigneeId) : undefined,
          note: v.note || undefined,
        })
      }
    >
      {({ register, watch, setValue, formState: { errors } }) => (
        <>
          <FormField
            label="Follow up on"
            required
            error={errors.dueAt}
          >
            <Input type="datetime-local" {...register('dueAt')} />
          </FormField>

          {canPick && (
            <FormField
              label="Assign to"
              className="full"
              error={errors.assigneeId}
            >
              {employees.isLoading ? <div className="state" role="status">Loading eligible employees…</div>
                : employees.isError ? <div className="alert alert-danger" role="alert">Employee options could not be loaded: {employees.error?.message || 'Retry after checking your connection.'}</div>
                  : <EmployeePicker employees={employees.data || []} value={watch('assigneeId')} onChange={(value) => setValue('assigneeId', value, { shouldDirty: true })} disabled={!employees.data?.length} label={employees.data?.length ? 'Select an employee' : 'No eligible employees'} />}
            </FormField>
          )}
          {canPick && !employees.isLoading && !employees.isError && !employees.data?.length && <div className="state full">No eligible active employees are available.</div>}

          <FormField
            label="What to do"
            className="full"
            error={errors.note}
          >
            <Input
              multiline
              rows={3}
              placeholder="e.g. Collect salary slips and bank statement"
              {...register('note')}
            />
          </FormField>
        </>
      )}
    </FormDialog>
  );
}

/* ---------- Change Lead Status ---------- */

function StatusDialog({ lead, onClose }) {
  const transitions = lead.allowedTransitions || [];

  const save = useApiMutation(
    (b) => leadApi.changeStatus(lead.id, b),
    {
      invalidate: REFRESH,
      success: 'Status updated',
    }
  );

  const schema = z
    .object({
      status: z.string().min(1, 'Choose the new status'),
      reason: z.string().max(500, 'Reason is too long').optional(),
      reviewAt: z.string().optional(),
      note: z.string().max(500, 'Note is too long').optional(),
    })
    .superRefine((v, ctx) => {
      const transition = transitions.find(
        (x) => x.status === v.status
      );

      if (transition?.requiresReason && !v.reason?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['reason'],
          message: 'Enter a reason',
        });
      }

      if (transition?.requiresReviewDate && !v.reviewAt) {
        ctx.addIssue({
          code: 'custom',
          path: ['reviewAt'],
          message: 'Choose a review date',
        });
      }

      if (v.reviewAt && !futureOnly(v.reviewAt)) {
        ctx.addIssue({
          code: 'custom',
          path: ['reviewAt'],
          message: 'Pick a time in the future',
        });
      }
    });

  const statusOptions = transitions.map((t) => ({
    value: t.status,
    label: LEAD_STATUS[t.status]?.label || t.status,
  }));

  return (
    <FormDialog
      title={`Change status · ${lead.leadNumber}`}
      schema={schema}
      defaults={{
        status: '',
        reason: '',
        reviewAt: '',
        note: '',
      }}
      submitLabel="Update status"
      onClose={onClose}
      onSubmit={(v) =>
        save.mutateAsync({
          status: v.status,
          reason: v.reason?.trim() || undefined,
          reviewAt: toLocalDateTimeString(v.reviewAt),
          note: v.note || undefined,
        })
      }
    >
      {({ register, watch, formState: { errors } }) => {
        const picked = transitions.find(
          (x) => x.status === watch('status')
        );

        return (
          <>
            <FormField label="Current status" className="full">
              <Input
                value={LEAD_STATUS[lead.status]?.label || lead.status}
                disabled
                readOnly
              />
            </FormField>

            <FormField
              label="Move to"
              required
              className="full"
              error={errors.status}
            >
              <Select
                {...register('status')}
                options={statusOptions}
                placeholder="Select…"
                invalid={!!errors.status}
              />
            </FormField>

            {picked?.requiresReason && (
              <FormField
                label="Reason"
                required
                className="full"
                error={errors.reason}
              >
                <Input multiline rows={3} maxLength={500} {...register('reason')} invalid={!!errors.reason} />
              </FormField>
            )}

            {picked?.requiresReviewDate && (
              <FormField
                label="Review on"
                required
                className="full"
                error={errors.reviewAt}
              >
                <Input
                  type="datetime-local"
                  {...register('reviewAt')}
                />
              </FormField>
            )}

            <FormField
              label="Note"
              className="full"
              error={errors.note}
            >
              <Input multiline rows={3} {...register('note')} />
            </FormField>
          </>
        );
      }}
    </FormDialog>
  );
}

/* ---------- Assign / Reassign Lead ---------- */

function AssignDialog({ lead, onClose }) {
  const isReassign = Boolean(lead.owner);

  const employees = useQuery({
    queryKey: queryKeys.employees.options,
    queryFn: employeeApi.options,
    staleTime: 5 * 60_000,
  });

  // FIX: Assign passes employeeId directly.
  // leadApi.assign should send { toEmployeeId: employeeId }.
  // Reassign keeps its existing request payload.
  const save = useApiMutation(
    (b) =>
      isReassign
        ? leadApi.reassign(lead.id, b)
        : leadApi.assign(lead.id, b.employeeId),
    {
      invalidate: REFRESH,
      success: isReassign ? 'Lead reassigned' : 'Lead assigned',
    }
  );

  const schema = z.object({
    employeeId: z
      .string()
      .min(1, 'Choose an employee')
      .refine(
        (v) => String(lead.owner?.id) !== v,
        'This employee already owns the lead'
      ),
    reason: isReassign
      ? z.string().trim().min(3, 'Add a short reason for the change')
      : z.string().optional(),
  });

  return (
    <FormDialog
      title={
        isReassign
          ? `Reassign · ${lead.leadNumber}`
          : `Assign · ${lead.leadNumber}`
      }
      schema={schema}
      defaults={{ employeeId: '', reason: '' }}
      submitLabel={isReassign ? 'Reassign lead' : 'Assign lead'}
      onClose={onClose}
      onSubmit={(v) =>
        save.mutateAsync({
          employeeId: Number(v.employeeId),
          reason: v.reason || undefined,
        })
      }
    >
      {({ register, watch, setValue, formState: { errors } }) => (
        <>
          {isReassign && (
            <FormField label="Currently with" className="full">
              <Input value={lead.owner.name} disabled readOnly />
            </FormField>
          )}

          <FormField
            label={isReassign ? 'Move to' : 'Assign to'}
            required
            className="full"
            error={errors.employeeId}
          >
            {employees.isLoading ? <div className="state" role="status">Loading active employees…</div>
              : employees.isError ? <div className="alert alert-danger" role="alert">Employee options could not be loaded: {employees.error?.message || 'Retry after checking your connection.'}</div>
                : !employees.data?.length ? <div className="state" role="status">No active employees are available for assignment.</div>
                  : <EmployeePicker employees={employees.data} value={watch('employeeId')}
                    onChange={(value) => setValue('employeeId', value, { shouldDirty: true, shouldValidate: true })}
                    label="Select an employee" />}
          </FormField>

          <FormField
            label={isReassign ? 'Reason' : 'Note'}
            required={isReassign}
            className="full"
            error={errors.reason}
          >
            <Input
              multiline
              rows={3}
              placeholder={
                isReassign ? 'Why is this lead moving?' : 'Optional'
              }
              {...register('reason')}
            />
          </FormField>
        </>
      )}
    </FormDialog>
  );
}

/* ---------- Start Application ---------- */

function ApplicationDialog({ lead, onClose }) {
  const nav = useNavigate();
  const lenders = useMaster('lenders');

  const save = useApiMutation(applicationApi.create, {
    invalidate: REFRESH,
    success: 'Application started',
  });

  const schema = z.object({
    lenderId: z.string().min(1, 'Choose a lender'),
    requestedAmount: z.coerce
      .number()
      .positive('Amount must be greater than 0'),
  });

  return (
    <FormDialog
      title={`Start application · ${lead.customerName}`}
      schema={schema}
      defaults={{
        lenderId: '',
        requestedAmount: lead.requestedAmount || '',
      }}
      submitLabel="Start application"
      onClose={onClose}
      onSubmit={async (v) => {
        const created = await save.mutateAsync({
          leadId: lead.id,
          productId: lead.product?.id,
          lenderId: Number(v.lenderId),
          requestedAmount: v.requestedAmount,
        });

        if (created?.id) {
          nav(ROUTES.APPLICATION_DETAIL(created.id));
        }
      }}
    >
      {({ register, formState: { errors } }) => (
        <>
          <FormField label="Loan product" className="full">
            <Input
              value={lead.product?.name || '—'}
              disabled
              readOnly
            />
          </FormField>

          <FormField
            label="Lender"
            required
            error={errors.lenderId}
          >
            {lenders.isLoading ? <div className="state" role="status">Loading lenders…</div>
              : lenders.isError ? <div className="alert alert-danger" role="alert">Lenders could not be loaded: {lenders.error?.message || 'Retry after checking your connection.'}</div>
                : !lenders.data?.length ? <div className="state" role="status">No active lenders are available.</div>
                  : <Select
                    {...register('lenderId')}
                    options={toOptions(lenders.data)}
                    placeholder="Select…"
                    invalid={!!errors.lenderId}
                  />}
          </FormField>

          <FormField
            label="Requested amount (₹)"
            required
            error={errors.requestedAmount}
          >
            <Input
              type="number"
              min="0"
              {...register('requestedAmount')}
            />
          </FormField>
        </>
      )}
    </FormDialog>
  );
}

/* ---------- Lead Detail Actions ---------- */

export function LeadActions({ lead }) {
  const { user } = useAuth();
  const { can } = usePermission();
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setOpen(null);
  }, [lead.id]);

  const closed = CLOSED.includes(lead.status);
  const isOwner = lead.owner?.id === (user?.employeeId || user?.id);

  const canWork =
    !closed && (isOwner || can(P.LEAD_ASSIGN));

  const canStartApplication =
    canWork &&
    can(P.APPLICATION_EDIT) &&
    (lead.canStartApplication ?? (lead.allowedTransitions || []).some(
      (t) => t.status === 'APPLICATION_STARTED'
    ));

  const canChangeStatus =
    canWork &&
    can(P.LEAD_EDIT) &&
    (lead.allowedTransitions || []).length > 0;

  const canAssign = lead.owner
    ? can(P.LEAD_REASSIGN)
    : can(P.LEAD_ASSIGN);

  const buttons = [
    canWork &&
      can(P.CALL_CREATE) &&
      ['call', 'Log call', Phone, 'primary'],

    canWork &&
      can(P.FOLLOWUP_CREATE) &&
      ['followup', 'Add follow-up', CalendarPlus, 'secondary'],

    canChangeStatus &&
      ['status', 'Change status', ArrowRightLeft, 'secondary'],

    canStartApplication &&
      ['application', 'Start application', FilePlus2, 'secondary'],

    canAssign && [
      'assign',
      lead.owner ? 'Reassign' : 'Assign',
      UserPlus,
      'secondary',
    ],
  ].filter(Boolean);

  const close = () => setOpen(null);

  return (
    <>
      {buttons.map(([key, text, Icon, variant]) => (
        <Button
          key={key}
          variant={variant}
          icon={Icon}
          onClick={() => setOpen(key)}
        >
          {text}
        </Button>
      ))}

      {!buttons.length && (
        <span className="muted">
          {closed
            ? 'This lead is closed.'
            : 'Only the lead owner can take actions.'}
        </span>
      )}

      {open === 'call' && (
        <CallDialog lead={lead} onClose={close} />
      )}

      {open === 'followup' && (
        <FollowUpDialog lead={lead} onClose={close} />
      )}

      {open === 'status' && (
        <StatusDialog lead={lead} onClose={close} />
      )}

      {open === 'application' && (
        <ApplicationDialog lead={lead} onClose={close} />
      )}

      {open === 'assign' && (
        <AssignDialog lead={lead} onClose={close} />
      )}
    </>
  );
}
