import {useI18n} from '../../i18n/I18nContext';
import { useEffect, useMemo, useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { z } from 'zod';

import {
  AlertTriangle,
  ExternalLink,
  Plus,
} from 'lucide-react';

import { Drawer } from '../common/Drawer';

import { Button } from '../common/Button';

import { FormField } from '../common/FormField';

import { Input } from '../common/Input';

import { Select } from '../common/Select';

import { useDebounce } from '../../hooks/useDebounce';

import { usePermission } from '../../hooks/usePermission';

import { useAuth } from '../../hooks/useAuth';

import { P } from '../../constants/permissions';

import { PRIORITY_OPTIONS } from '../../constants/priorities';

import { leadApi } from '../../api/leadApi';
import { customerApi } from '../../api/customerApi';

import { applyServerErrors } from '../../utils/validation';
import { toLocalDateTimeString } from '../../utils/formatDate';


const schema = z.object({

  fullName: z
    .string()
    .trim()
    .min(2, 'Full name is required'),

  phone: z
    .string()
    .trim()
    .regex(
      /^[6-9]\d{9}$/,
      'Enter a valid 10-digit Indian mobile number'
    ),

  alternatePhone: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^[6-9]\d{9}$/.test(v),
      'Enter a valid 10-digit mobile number'
    ),

  email: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) =>
        !v ||
        z.string().email().safeParse(v).success,
      'Enter a valid email'
    ),

  city: z
    .string()
    .trim()
    .optional(),

  sourceId: z
    .string()
    .min(1, 'Source is required'),

  campaignId: z
    .string()
    .optional(),

  productId: z
    .string()
    .min(1, 'Loan product is required'),

  requestedAmount: z.coerce
    .number()
    .positive('Requested amount must be greater than 0'),

  tenureMonths: z.coerce
    .number()
    .int()
    .positive('Tenure is required'),

  employmentType: z
    .string()
    .min(1, 'Employment type is required'),

  monthlyIncome: z.coerce
    .number()
    .nonnegative('Monthly income cannot be negative'),

  priority: z
    .string()
    .min(1, 'Priority is required'),

  nextActionAt: z
    .string()
    .optional(),

  notes: z
    .string()
    .max(1200, 'Notes are too long')
    .optional(),

  departmentId: z
    .string()
    .optional(),

  ownerId: z
    .string()
    .optional(),

  customerId: z
    .string()
    .optional(),

});


const toOptions = (items = []) =>
  items.map((x) => ({
    value: String(
      x.id ??
      x.value ??
      x.code
    ),

    label:
      x.name ??
      x.fullName ??
      x.label ??
      x.code,
  }));


const EMPLOYMENT_TYPE_OPTIONS = [

  {
    value: 'SALARIED',
    label: 'Salaried',
  },

  {
    value: 'SELF_EMPLOYED',
    label: 'Self Employed',
  },

  {
    value: 'BUSINESS',
    label: 'Business Owner',
  },

  {
    value: 'PROFESSIONAL',
    label: 'Professional',
  },

  {
    value: 'STUDENT',
    label: 'Student',
  },

  {
    value: 'RETIRED',
    label: 'Retired',
  },

];


export function NewLeadDrawer({
  open,
  onClose,
  onCreated,
}) {

  const {t}=useI18n();
  const { can } = usePermission();

  const { user } = useAuth();

  const canAssign = can(P.LEAD_ASSIGN);

  const [meta, setMeta] = useState(null);

  const [metaError, setMetaError] = useState('');

  const [duplicate, setDuplicate] = useState(null);

  const [duplicateLoading, setDuplicateLoading] =
    useState(false);

  const [createAnyway, setCreateAnyway] =
    useState(false);

  const [formError, setFormError] =
    useState('');

  // ============================================================
  // CUSTOMER AUTOCOMPLETE STATE
  // ============================================================

  const [customerSuggestions, setCustomerSuggestions] =
    useState([]);

  const [customerSearchLoading, setCustomerSearchLoading] =
    useState(false);


  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    setValue,

    formState: {
      errors,
      isSubmitting,
    },

  } = useForm({

    resolver: zodResolver(schema),

    defaultValues: {

      priority: 'MEDIUM',

      employmentType: '',

      sourceId: '',

      campaignId: '',

      productId: '',

      departmentId: '',

      ownerId: '',

      customerId: '',

    },

  });


  // ============================================================
  // WATCH FORM VALUES
  // ============================================================

  const fullName =
    watch('fullName') || '';

  const phone =
    watch('phone') || '';

  const email =
    watch('email') || '';

  const sourceId =
    watch('sourceId') || '';


  // ============================================================
  // DEBOUNCE
  // ============================================================

  const debouncedFullName =
    useDebounce(fullName, 450);

  const debouncedPhone =
    useDebounce(phone, 450);

  const debouncedEmail =
    useDebounce(email, 450);


  // ============================================================
  // LOAD META DATA
  // ============================================================

  useEffect(() => {

    if (!open) {
      return;
    }

    setFormError('');

    setDuplicate(null);

    setCreateAnyway(false);

    setMetaError('');

    setCustomerSuggestions([]);

    setCustomerSearchLoading(false);

    reset({

      priority: 'MEDIUM',

      employmentType: '',

      sourceId: '',

      campaignId: '',

      productId: '',

      departmentId: '',

      ownerId: '',

      customerId: '',

    });


    leadApi
      .formMeta()
      .then((data) => {

        setMeta(data);

      })
      .catch((e) => {

        setMetaError(
          e.message ||
          'Could not load form options'
        );

      });

  }, [open, reset]);


  // ============================================================
  // CUSTOMER AUTOCOMPLETE SEARCH
  // ============================================================

  useEffect(() => {

    if (!open) {
      return;
    }

    const query =
      debouncedFullName.trim();

    if (query.length < 2) {

      setCustomerSuggestions([]);

      setCustomerSearchLoading(false);

      return;
    }


    let active = true;

    setCustomerSearchLoading(true);


    customerApi.searchForLead(query)
      .then((customers) => {

        if (!active) {
          return;
        }

        setCustomerSuggestions(
          customers.slice(0, 10)
        );

      })

      .catch(() => {

        if (active) {

          setCustomerSuggestions([]);

        }

      })

      .finally(() => {

        if (active) {

          setCustomerSearchLoading(false);

        }

      });


    return () => {

      active = false;

    };

  }, [
    open,
    debouncedFullName,
  ]);


  // ============================================================
  // SELECT EXISTING CUSTOMER
  // ============================================================

  const selectCustomer = (customer) => {

    setValue(
      'customerId',
      customer?.id
        ? String(customer.id)
        : '',
      {
        shouldValidate: true,
      }
    );


    setValue(
      'fullName',
      customer?.fullName || '',
      {
        shouldValidate: true,
        shouldDirty: true,
      }
    );


    setValue(
      'phone',
      customer?.phone || '',
      {
        shouldValidate: true,
        shouldDirty: true,
      }
    );


    setValue(
      'email',
      customer?.email || '',
      {
        shouldValidate: true,
        shouldDirty: true,
      }
    );


    if (customer?.alternatePhone) {

      setValue(
        'alternatePhone',
        customer.alternatePhone,
        {
          shouldValidate: true,
          shouldDirty: true,
        }
      );

    }


    setCustomerSuggestions([]);

  };


  // ============================================================
  // DUPLICATE CHECK
  // ============================================================

  useEffect(() => {

    if (!open) {
      return;
    }


    const validPhone =
      /^[6-9]\d{9}$/.test(
        debouncedPhone
      );


    const validEmail =
      debouncedEmail &&
      debouncedEmail.includes('@');


    if (!validPhone && !validEmail) {

      setDuplicate(null);

      setDuplicateLoading(false);

      return;

    }


    let active = true;

    setDuplicateLoading(true);


    leadApi
      .checkDuplicate({

        phone:
          validPhone
            ? debouncedPhone
            : '',

        email:
          validEmail
            ? debouncedEmail
            : '',

      })

      .then((d) => {

        if (active) {

          setDuplicate(
            d?.match || null
          );

          setCreateAnyway(false);

        }

      })

      .catch(() => {

        if (active) {

          setDuplicate(null);

        }

      })

      .finally(() => {

        if (active) {

          setDuplicateLoading(false);

        }

      });


    return () => {

      active = false;

    };

  }, [
    open,
    debouncedPhone,
    debouncedEmail,
  ]);


  // ============================================================
  // CAMPAIGN FILTER
  // ============================================================

  const campaigns = useMemo(() => {

    const all =
      meta?.campaigns || [];


    if (!sourceId) {

      return all;

    }


    return all.filter((campaign) => {

      /*
       * Backend returns campaign source like:
       *
       * source: {
       *   id: 1,
       *   name: "Website"
       * }
       *
       * Some API versions may return sourceId directly.
       *
       * Support both formats.
       */

      const campaignSourceId =
        campaign.sourceId ??
        campaign.source?.id;


      return (
        !campaignSourceId ||
        String(campaignSourceId) ===
        String(sourceId)
      );

    });

  }, [
    meta,
    sourceId,
  ]);


  // ============================================================
  // SUBMIT
  // ============================================================

  const submit =
    handleSubmit(async (values) => {

      setFormError('');


      if (
        duplicate &&
        !createAnyway
      ) {

        setFormError(
          'A matching lead already exists. Open it, or select “Create anyway”.'
        );

        return;

      }


      // ========================================================
      // API PAYLOAD
      // ========================================================

      const payload = {

        customerId:
          values.customerId
            ? Number(values.customerId)
            : null,

        customerName:
          values.fullName,

        phone:
          values.phone,

        alternatePhone:
          values.alternatePhone ||
          null,

        email:
          values.email ||
          null,

        city:
          values.city ||
          null,

        sourceId:
          Number(values.sourceId),

        campaignId:
          values.campaignId
            ? Number(values.campaignId)
            : null,

        productId:
          Number(values.productId),

        requestedAmount:
          Number(values.requestedAmount),

        tenureMonths:
          Number(values.tenureMonths),

        employmentType:
          values.employmentType,

        monthlyIncome:
          Number(
            values.monthlyIncome || 0
          ),

        priority:
          values.priority,

        nextActionAt:
          values.nextActionAt
            ? toLocalDateTimeString(values.nextActionAt)
            : null,

        notes:
          values.notes ||
          null,

        departmentId:
          canAssign &&
          values.departmentId
            ? Number(values.departmentId)
            : null,

        ownerId:
          canAssign &&
          values.ownerId
            ? Number(values.ownerId)
            : null,

        createAnyway,

      };


      try {

        const created =
          await leadApi.create(
            payload
          );


        // Send newly created lead
        // to parent Leads page
        onCreated(created);


      } catch (err) {

        const unmapped =
          applyServerErrors(
            err,
            setError,
            Object.keys(
              schema.shape
            )
          );


        setFormError(

          unmapped[0] ||

          err.message ||

          'Could not create lead'

        );

      }

    });


  // ============================================================
  // UI
  // ============================================================

  return (

    <Drawer

      open={open}

      onClose={onClose}

      title="Add New Lead"

      footer={

        <>

          <Button

            variant="secondary"

            onClick={onClose}

            disabled={isSubmitting}

          >
            Cancel

          </Button>


          <Button

            icon={Plus}

            loading={isSubmitting}

            onClick={submit}

            data-testid="new-lead-submit"

          >
            Create lead

          </Button>

        </>

      }

    >

      {/* META ERROR */}

      {metaError && (

        <div

          className="badge tone-danger"

          style={{

            height: 'auto',

            padding: 9,

            marginBottom: 12,

          }}

        >

          {metaError}

        </div>

      )}


      {/* ========================================================
          CUSTOMER
      ======================================================== */}

      <div className="lead-form-section">

        <div className="lead-form-section-title">

          {t('Customer')}

        </div>


        <div className="form-grid">


          {/* FULL NAME */}

          <FormField

            label="Full name"

            required

            error={errors.fullName}

          >

            <div
              style={{
                position: 'relative',
              }}
            >

              <Input

                {...register('fullName', {

                  onChange: () => {

                    // If user changes the name
                    // after selecting a customer,
                    // remove the old customer ID.

                    setValue(
                      'customerId',
                      ''
                    );

                    setCustomerSuggestions([]);

                  },

                })}

                invalid={
                  !!errors.fullName
                }

                placeholder="Customer full name"

                autoComplete="off"

              />


              {customerSearchLoading && (

                <div

                  style={{

                    position: 'absolute',

                    right: 12,

                    top: '50%',

                    transform:
                      'translateY(-50%)',

                    fontSize: 12,

                    opacity: 0.6,

                    pointerEvents: 'none',

                  }}

                >

                  Searching...

                </div>

              )}


              {customerSuggestions.length > 0 && (

                <div

                  style={{

                    position: 'absolute',

                    top:
                      'calc(100% + 4px)',

                    left: 0,

                    right: 0,

                    zIndex: 1000,

                    background: 'var(--surface)',

                    border:
                      '1px solid #ddd',

                    borderRadius: 8,

                    boxShadow:
                      '0 8px 24px rgba(0,0,0,0.12)',

                    maxHeight: 240,

                    overflowY: 'auto',

                  }}

                >

                  {customerSuggestions.map(
                    (customer) => (

                      <button

                        key={customer.id}

                        type="button"

                        onClick={() =>
                          selectCustomer(
                            customer
                          )
                        }

                        style={{

                          width: '100%',

                          textAlign: 'left',

                          border: 'none',

                          background:
                            'transparent',

                          padding:
                            '10px 12px',

                          cursor: 'pointer',

                          borderBottom:
                            '1px solid #eee',

                        }}

                      >

                        <div

                          style={{

                            fontWeight: 600,

                            fontSize: 14,

                          }}

                        >

                          {
                            customer.fullName
                          }

                        </div>


                        <div

                          style={{

                            fontSize: 12,

                            opacity: 0.65,

                            marginTop: 3,

                          }}

                        >

                          {
                            customer.phone ||
                            'No phone'
                          }

                          {customer.email
                            ? ` · ${customer.email}`
                            : ''}

                        </div>


                      </button>

                    )

                  )}

                </div>

              )}

            </div>

          </FormField>


          {/* PHONE */}

          <FormField

            label="Phone"

            required

            error={errors.phone}

          >

            <Input

              {...register('phone')}

              invalid={
                !!errors.phone
              }

              inputMode="numeric"

              maxLength={10}

              placeholder="10-digit mobile number"

            />

          </FormField>


          {/* ALTERNATE PHONE */}

          <FormField

            label="Alternate phone"

            error={
              errors.alternatePhone
            }

          >

            <Input

              {...register(
                'alternatePhone'
              )}

              invalid={
                !!errors.alternatePhone
              }

              inputMode="numeric"

              maxLength={10}

            />

          </FormField>


          {/* EMAIL */}

          <FormField

            label="Email"

            error={errors.email}

          >

            <Input

              {...register('email')}

              invalid={
                !!errors.email
              }

              type="email"

            />

          </FormField>


          {/* CITY */}

          <FormField

            label="City"

            error={errors.city}

            className="full"

          >

            <Input

              {...register('city')}

            />

          </FormField>


        </div>

      </div>


      {/* ========================================================
          DUPLICATE WARNING
      ======================================================== */}

      {(duplicateLoading ||
        duplicate) && (

        <div

          className={`duplicate-warning ${
            duplicate
              ? 'show'
              : ''
          }`}

        >

          <div

            className="row"

            style={{

              alignItems:
                'flex-start',

            }}

          >

            <AlertTriangle
              size={18}
            />


            <div

              style={{

                flex: 1,

              }}

            >

              <div

                className="cell-strong"

              >

                {duplicateLoading

                  ? 'Checking for duplicate lead…'

                  : 'Possible duplicate found'

                }

              </div>


              {duplicate && (

                <>

                  <div

                    className="cell-sub"

                    style={{

                      marginTop: 4,

                    }}

                  >

                    {duplicate.leadNumber}

                    {' · '}

                    {duplicate.customerName}

                    {' · '}

                    {duplicate.status}

                    {' · Owner: '}

                    {duplicate.owner?.name ||

                      'Unassigned'}

                  </div>


                  <div

                    className="row wrap"

                    style={{

                      marginTop: 10,

                    }}

                  >

                    <Button

                      variant="secondary"

                      size="sm"

                      icon={ExternalLink}

                      onClick={() =>

                        onCreated({

                          ...duplicate,

                          _openOnly:
                            true,

                        })

                      }

                    >

                      Open existing lead

                    </Button>


                    <label

                      className="row"

                      style={{

                        fontSize: 12,

                      }}

                    >

                      <input

                        type="checkbox"

                        checked={
                          createAnyway
                        }

                        onChange={(e) =>

                          setCreateAnyway(
                            e.target.checked
                          )

                        }

                      />

                      Create anyway

                    </label>

                  </div>

                </>

              )}

            </div>

          </div>

        </div>

      )}


      {/* ========================================================
          LEAD & LOAN REQUIREMENT
      ======================================================== */}

      <div className="lead-form-section">

        <div className="lead-form-section-title">

          {t('Lead & Loan Requirement')}

        </div>


        <div className="form-grid">


          {/* SOURCE */}

          <FormField

            label="Source"

            required

            error={errors.sourceId}

          >

            <Select

              {...register(
                'sourceId'
              )}

              invalid={
                !!errors.sourceId
              }

              placeholder="Select source…"

              options={toOptions(
                meta?.sources
              )}

            />

          </FormField>


          {/* CAMPAIGN */}

          <FormField

            label="Campaign"

            error={errors.campaignId}

          >

            <Select

              {...register(
                'campaignId'
              )}

              placeholder="Select campaign…"

              options={toOptions(
                campaigns
              )}

            />

          </FormField>


          {/* LOAN PRODUCT */}

          <FormField

            label="Loan product"

            required

            error={errors.productId}

          >

            <Select

              {...register(
                'productId'
              )}

              invalid={
                !!errors.productId
              }

              placeholder="Select product…"

              options={toOptions(
                meta?.loanProducts
              )}

            />

          </FormField>


          {/* AMOUNT */}

          <FormField

            label="Requested amount (₹)"

            required

            error={
              errors.requestedAmount
            }

          >

            <Input

              {...register(
                'requestedAmount'
              )}

              invalid={
                !!errors.requestedAmount
              }

              type="number"

              min="1"

            />

          </FormField>


          {/* TENURE */}

          <FormField

            label="Tenure (months)"

            required

            error={
              errors.tenureMonths
            }

          >

            <Input

              {...register(
                'tenureMonths'
              )}

              invalid={
                !!errors.tenureMonths
              }

              type="number"

              min="1"

            />

          </FormField>


          {/* EMPLOYMENT */}

          <FormField

            label="Employment type"

            required

            error={
              errors.employmentType
            }

          >

            <Select

              {...register(
                'employmentType'
              )}

              invalid={
                !!errors.employmentType
              }

              placeholder="Select…"

              options={
                EMPLOYMENT_TYPE_OPTIONS
              }

            />

          </FormField>


          {/* MONTHLY INCOME */}

          <FormField

            label="Monthly income (₹)"

            required

            error={
              errors.monthlyIncome
            }

          >

            <Input

              {...register(
                'monthlyIncome'
              )}

              invalid={
                !!errors.monthlyIncome
              }

              type="number"

              min="0"

            />

          </FormField>


          {/* PRIORITY */}

          <FormField

            label="Priority"

            required

            error={errors.priority}

          >

            <Select

              {...register(
                'priority'
              )}

              invalid={
                !!errors.priority
              }

              options={
                PRIORITY_OPTIONS
              }

            />

          </FormField>


          {/* NEXT ACTION */}

          <FormField

            label="Next action date & time"

            className="full"

          >

            <Input

              {...register(
                'nextActionAt'
              )}

              type="datetime-local"

            />

          </FormField>


          {/* NOTES */}

          <FormField

            label="Notes"

            className="full"

          >

            <Input

              multiline

              {...register('notes')}

              placeholder="Customer requirement, preferred calling time, important context…"

            />

          </FormField>


        </div>

      </div>


      {/* ========================================================
          ASSIGNMENT
      ======================================================== */}

      <div className="lead-form-section">

        <div className="lead-form-section-title">

          {t('Assignment')}

        </div>


        {canAssign ? (

          <div className="form-grid">


            {/* DEPARTMENT */}

            <FormField

              label="Department"

            >

              <Select

                {...register(
                  'departmentId'
                )}

                placeholder="Unassigned / select department"

                options={toOptions(
                  meta?.departments
                )}

              />

            </FormField>


            {/* OWNER */}

            <FormField

              label="Owner"

            >

              <Select

                {...register(
                  'ownerId'
                )}

                placeholder="Unassigned / select employee"

                options={toOptions(
                  meta?.employees
                )}

              />

            </FormField>


          </div>

        ) : (

          <div

            className="assignment-note"

          >

            This lead will be assigned to{' '}

            <b>

              {user?.name ||
                'you'}

            </b>

            {' '}automatically.

          </div>

        )}

      </div>


      {/* ========================================================
          FORM ERROR
      ======================================================== */}

      {formError && (

        <div

          className="badge tone-danger"

          style={{

            height: 'auto',

            padding: 9,

            width: '100%',

          }}

        >

          {formError}

        </div>

      )}


    </Drawer>

  );

}
