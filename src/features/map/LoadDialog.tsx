/**
 * Load = palletize at A1, then the shuttle stores the pallet at the chosen free location.
 * Client rules mirror the API so most mistakes are caught instantly; the server still decides.
 */
import { useEffect } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ApiError, errorMessage } from '../../api/client'
import { useLoadPallet } from '../../api/warehouse'
import { useNotify } from '../../app/notifications'
import { useIsDesktop } from '../../lib/useIsDesktop'

const schema = z.object({
  pallet_number: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,32}$/, 'Use 1-32 letters, numbers, dashes or underscores.'),
  barcode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{4,64}$/, 'Use 4-64 letters and numbers only.'),
  product_name: z.string().trim().min(1, 'Enter the item or product name.').max(120, 'Use at most 120 characters.'),
  quantity: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number.')
    .refine((v) => Number(v) >= 1 && Number(v) <= 1_000_000, 'Enter a quantity between 1 and 1,000,000.'),
  location: z.string().min(1, 'Choose a free destination.'),
})
type LoadForm = z.infer<typeof schema>
const FIELDS = ['pallet_number', 'barcode', 'product_name', 'quantity', 'location'] as const

interface Props {
  open: boolean
  freeCodes: string[]
  initialLocation: string | null
  onClose: () => void
  onLoaded: (code: string) => void
}

export function LoadDialog({ open, freeCodes, initialLocation, onClose, onLoaded }: Props) {
  const isDesktop = useIsDesktop()
  const notify = useNotify()
  const load = useLoadPallet()
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoadForm>({
    resolver: zodResolver(schema),
    defaultValues: { pallet_number: '', barcode: '', product_name: '', quantity: '', location: '' },
  })

  useEffect(() => {
    if (open) reset({ pallet_number: '', barcode: '', product_name: '', quantity: '', location: initialLocation ?? '' })
  }, [open, initialLocation, reset])

  const onSubmit = async (values: LoadForm) => {
    try {
      const result = await load.mutateAsync({
        pallet_number: values.pallet_number.trim(),
        barcode: values.barcode.trim(),
        product_name: values.product_name.trim(),
        quantity: Number(values.quantity),
        location: values.location,
      })
      notify(`Pallet ${result.pallet.pallet_number} loaded to ${result.location}.`)
      onLoaded(result.location)
      onClose()
    } catch (error) {
      if (error instanceof ApiError) {
        for (const field of FIELDS) {
          const message = error.fields[field]?.[0]
          if (message) setError(field, { message })
        }
      }
      // Conflicts (409) and anything else: explain at the top; the map has already been refreshed.
      setError('root', { message: errorMessage(error) })
    }
  }

  const selectedNoLongerFree = (value: string) => value !== '' && !freeCodes.includes(value)

  return (
    <Dialog open={open} onClose={onClose} fullScreen={!isDesktop} fullWidth maxWidth="sm" aria-labelledby="load-title">
      <DialogTitle id="load-title">Load pallet</DialogTitle>
      <Stack component="form" noValidate onSubmit={handleSubmit(onSubmit)} sx={{ display: 'contents' }}>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="info" variant="outlined" role="note">
              The pallet is formed at transfer point A1, then the shuttle stores it at the destination.
            </Alert>
            {errors.root?.message && (
              <Alert severity="error" role="alert">
                {errors.root.message}
              </Alert>
            )}
            <TextField
              label="Pallet number"
              autoFocus
              {...register('pallet_number')}
              error={Boolean(errors.pallet_number)}
              helperText={errors.pallet_number?.message ?? 'Stored in capitals, e.g. P-2001'}
            />
            <TextField
              label="Barcode"
              {...register('barcode')}
              error={Boolean(errors.barcode)}
              helperText={errors.barcode?.message}
            />
            <TextField
              label="Product name"
              {...register('product_name')}
              error={Boolean(errors.product_name)}
              helperText={errors.product_name?.message}
            />
            <TextField
              label="Quantity"
              inputMode="numeric"
              {...register('quantity')}
              error={Boolean(errors.quantity)}
              helperText={errors.quantity?.message ?? 'Units of the product on this pallet (whole number, 1 to 1,000,000). One location holds one pallet.'}
            />
            <Controller
              name="location"
              control={control}
              render={({ field }) => (
                <TextField
                  select
                  label="Destination"
                  {...field}
                  error={Boolean(errors.location)}
                  helperText={errors.location?.message ?? `${freeCodes.length} free storage locations`}
                >
                  {/* keep a just-taken selection visible so the server can explain the conflict */}
                  {field.value && selectedNoLongerFree(field.value) && (
                    <MenuItem value={field.value} disabled>
                      {field.value} (just taken)
                    </MenuItem>
                  )}
                  {freeCodes.map((code) => (
                    <MenuItem key={code} value={code}>
                      {code}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Loading…' : 'Load'}
          </Button>
        </DialogActions>
      </Stack>
    </Dialog>
  )
}
