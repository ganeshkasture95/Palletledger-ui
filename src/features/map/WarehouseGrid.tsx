import { Box, ButtonBase, Typography } from '@mui/material'
import { keyframes } from '@mui/material/styles'
import type { Cell } from '../../api/warehouse'
import { STATUS } from '../../app/theme'
import type { LocationStatus } from '../../app/theme'

const COLUMNS = ['A', 'B', 'C', 'D', 'E']
const ROWS = [1, 2, 3, 4, 5]

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(30, 79, 163, 0.6); }
  100% { box-shadow: 0 0 0 10px rgba(30, 79, 163, 0); }
`

function cellStatus(cell: Cell): LocationStatus {
  if (cell.kind === 'TRANSFER') return 'transfer'
  return cell.pallet ? 'occupied' : 'free'
}

function cellText(cell: Cell): string {
  const status = cellStatus(cell)
  if (status === 'transfer') return 'Transfer'
  return cell.pallet ? cell.pallet.pallet_number : 'Free'
}

function cellAriaLabel(cell: Cell): string {
  const status = cellStatus(cell)
  if (status === 'transfer') return `${cell.code}, transfer point, pallets pass through here`
  if (cell.pallet) return `${cell.code}, occupied, pallet ${cell.pallet.pallet_number}, ${cell.pallet.product_name}`
  return `${cell.code}, free storage location`
}

interface Props {
  cells: Cell[]
  selected: string | null
  highlighted: string | null
  onSelect: (code: string) => void
}

/** The 5×5 floor. Each cell is a button with colour AND text (and a full description for screen readers). */
export function WarehouseGrid({ cells, selected, highlighted, onSelect }: Props) {
  const byCode = new Map(cells.map((c) => [c.code, c]))
  return (
    <Box
      role="grid"
      aria-label="Warehouse floor, 5 by 5"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto repeat(5, minmax(0, 1fr))',
        gap: { xs: 0.75, sm: 1 },
        maxWidth: 760,
      }}
    >
      <Box />
      {COLUMNS.map((col) => (
        <Typography key={col} align="center" variant="subtitle2" color="text.secondary" aria-hidden>
          {col}
        </Typography>
      ))}
      {ROWS.map((row) => (
        <Box key={row} role="row" sx={{ display: 'contents' }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ alignSelf: 'center', pr: 0.5 }} aria-hidden>
            {row}
          </Typography>
          {COLUMNS.map((col) => {
            const cell = byCode.get(`${col}${row}`)
            if (!cell) return <Box key={col} />
            const status = cellStatus(cell)
            const s = STATUS[status]
            return (
              <ButtonBase
                key={cell.code}
                role="gridcell"
                data-testid={`cell-${cell.code}`}
                data-status={status}
                aria-label={cellAriaLabel(cell)}
                aria-selected={selected === cell.code}
                onClick={() => onSelect(cell.code)}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  minHeight: { xs: 64, sm: 84 },
                  p: { xs: 0.75, sm: 1.25 },
                  borderRadius: 1.5,
                  border: 2,
                  borderStyle: status === 'transfer' ? 'dashed' : 'solid',
                  borderColor: selected === cell.code ? 'primary.main' : s.border,
                  bgcolor: s.background,
                  color: s.text,
                  textAlign: 'left',
                  overflow: 'hidden',
                  animation: highlighted === cell.code ? `${pulse} 0.9s ease-out 3` : 'none',
                  '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  {cell.code}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 600,
                    fontSize: { xs: '0.7rem', sm: '0.85rem' },
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {cellText(cell)}
                </Typography>
              </ButtonBase>
            )
          })}
        </Box>
      ))}
    </Box>
  )
}
