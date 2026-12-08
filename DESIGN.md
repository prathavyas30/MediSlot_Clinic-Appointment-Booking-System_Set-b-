# MediSlot Clinic Appointment System — Design System (`DESIGN.md`)

This document captures the exact design tokens, typography, component specs, and layout rules extracted from the five Google Stitch screens for **MediSlot Clinic Appointment System** (`projects/2003928412173968852`).

---

## 1. Color Tokens

### Brand & Semantic Colors
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `brand-teal` / `primary` | `#0F766E` | Primary CTAs, active borders, brand icon badge, fee highlights |
| `on-primary` | `#FFFFFF` | Text/icons on `primary` |
| `primary-container` | `#CCFBF1` | Active nav links, selected doctor/visit cards, booked morning slot pills |
| `on-primary-container` | `#003733` | Text/icons inside `primary-container` |
| `brand-navy` / `secondary` | `#164E63` | Page/brand headings (`MediSlot`), doctor portal header badge, mono IDs |
| `on-secondary` | `#FFFFFF` | Text/icons on `secondary` |
| `secondary-container` | `#E0F2FE` | Video visit badges, Doctor Portal header button |
| `on-secondary-container` | `#003546` | Text/icons inside `secondary-container` |
| `brand-mint` | `#10B981` | Live "Available for Clinic" status indicator dot |
| `tertiary` | `#005E3F` | Success confirmations, completed state indicators |
| `tertiary-container` | `#DCFCE7` | Confirmation banner, 80% fee discount pill, doctor availability pill |
| `on-tertiary-container` | `#003824` | Text inside `tertiary-container` |
| `error` | `#BA1A1A` | Logout text, error banner border/button, destructive hover states |
| `error-container` | `#FFDAD6` | Error banner background, Cancel button rest state |
| `on-error-container` | `#93000A` | Cancel button / error alert text |

### Neutral & Surface Hierarchy
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `background` | `#F7FAF8` | Page canvas background |
| `on-background` | `#181C1C` | Default body text |
| `surface` | `#FFFFFF` | Cards, sticky header, table surface, inputs |
| `surface-container-lowest` | `#FFFFFF` | Elevated surfaces |
| `surface-container-low` | `#F1F5F4` | Appointment card detail wells, table header, role switcher track, left auth panel |
| `surface-container` | `#E8EEEC` | Skeleton placeholders, secondary neutral badges |
| `surface-container-high` | `#DEE6E4` | High-contrast neutral containers |
| `on-surface` | `#181C1C` | Primary card & table headings |
| `on-surface-variant` | `#475554` | Subtitles, metadata, inactive nav links |
| `outline` | `#6E7977` | Helper captions, input icons, footer text |
| `outline-variant` | `#D5DFDD` | Card borders, dividers, input borders |

### Appointment Status Badge Tokens
| Status | Background Token | Background Hex | Text Token | Text Hex |
| :--- | :--- | :--- | :--- | :--- |
| `Booked` | `status-booked-bg` | `#DBEAFE` | `status-booked-text` | `#1E40AF` |
| `Checked-in` | `status-checked-in-bg` | `#CCFBF1` | `status-checked-in-text` | `#0F766E` |
| `In-consultation` | `status-in-consultation-bg` | `#FFEDD5` | `status-in-consultation-text` | `#9A3412` |
| `Completed` | `status-completed-bg` | `#DCFCE7` | `status-completed-text` | `#166534` |
| `Cancelled` | `status-cancelled-bg` | `#F1F5F9` | `status-cancelled-text` | `#475569` |

---

## 2. Typography

- **Display & Headline (`Alata`):**
  - `display-md`: `36px` / `44px`, letter-spacing `-0.5px`, weight `400`
  - `display-md-mobile`: `28px` / `36px`, letter-spacing `-0.25px`, weight `400`
  - `headline-lg`: `28px` / `36px`, letter-spacing `-0.25px`, weight `400`
  - `headline-md`: `22px` / `28px`, letter-spacing `0px`, weight `400`
- **Title, Body & Label (`Instrument Sans`, weights 400–700):**
  - `title-lg`: `18px` / `26px`, weight `600`
  - `title-md`: `16px` / `24px`, weight `600`
  - `body-lg`: `16px` / `24px`, weight `400`
  - `body-md`: `14px` / `20px`, weight `400`
  - `label-lg`: `14px` / `20px`, letter-spacing `0.1px`, weight `600`
  - `label-sm`: `12px` / `16px`, letter-spacing `0.25px`, weight `600`
- **Monospace (`Source Code Pro`, weights 500–600):**
  - `mono-md`: `13px` / `18px`, weight `600` — appointment numbers (`#MS-xxxx`) and time slots (`09:00`–`12:30`)
- **Iconography:** `Material Symbols Outlined`

---

## 3. Shape, Spacing & Transitions

- **Border Radius:** `sm`: `6px`, `DEFAULT`: `8px`, `md`: `12px`, `lg`: `16px`, `xl`: `24px`, `full`: `9999px`
- **Spacing Scale:** `gutter-xs`: `4px`, `gutter-sm`: `8px`, `gutter-md`: `16px`, `gutter-lg`: `24px`, `gutter-xl`: `32px`, `section`: `40px`, `page-margin`: `24px`
- **Transitions:**
  - `state-change`: `150ms ease-out`
  - `surface-enter`: `220ms cubic-bezier(0.2, 0, 0, 1)`

---

## 4. Currency & Domain Standardization

- All monetary values across all screens use **Indian Rupees (`₹`)** consistently (`₹800`, `₹640`, etc.).
- Video consultation fee is calculated as **80% of the doctor's standard consultation fee** (`Math.round(consultationFee * 0.8)`).
- Morning clinic slots are strictly 30-minute intervals: `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`.

---

## 5. Screen & Component Inventory

1. **Login & Register (`LoginPage`)**: 12-column split card (`max-w-5xl`), left clinical highlight panel with `4/3` illustration + 3 clinic stats (`12+ Specialists`, `20% Video Savings`, `30m Slot Precision`), right form with `Patient` / `Doctor` role tabs, conditional `Full name` + `Phone` (10-digit) fields in Register mode, Email, Password + visibility toggle, and mode switch.
2. **Book Appointment (`BookAppointmentPage`)**: Sticky Patient Portal header, 12-column grid (`7` cols left: Available Specialists directory + Appointment Details form with `In-person` / `Video` radio cards; `5` cols right: live `Booking Summary` with `₹` fee & 80% video discount breakdown), plus confirmation banner on submit.
3. **My Appointments (`MyAppointmentsPage`)**: Filter toolbar (`Status Filter`, `Visit Type Filter`), responsive 3-column card grid rendering `AppointmentCard`, plus loading skeleton and error retry states.
4. **Doctor Panel (`DoctorPanelPage`, lazy-loaded)**: Sticky Doctor Portal header with live `Available for Clinic` / `On Break` toggle, 4 KPI stat cards (`Today's Appointments`, `Checked-in Waiting`, `In Consultation`, `Completed Today`), Morning Slots (`09:00 – 12:30`) availability strip, and patient queue table with status progression actions (`Booked → Checked-in → In-consultation → Completed`).
5. **Reusable Appointment Card (`AppointmentCard`)**: Displays `#MS-xxxx` mono code, optional `VIDEO` badge, doctor name & specialization, status pill, `Date & Time` + `Consultation Fee (₹)` well, visit type footer, and `Cancel` button (only shown when `status === 'Booked'`).
