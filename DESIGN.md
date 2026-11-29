# Design Brief

## Direction

Quiet Ledger — a calm, ink-and-paper Chinese review workbench for dense case, rule and reply data.

## Tone

Utilitarian editorial: restrained cool paper, deep ink sidebar, color reserved for status and risk so data reads first.

## Differentiation

Left risk rails and tinted status badges make every table row's risk and approval state scannable at a glance.

## Color Palette

| Token       | OKLCH            | Role                                   |
| ----------- | ---------------- | -------------------------------------- |
| background  | 0.975 0.004 235  | Cool paper page canvas                 |
| foreground  | 0.22 0.025 245   | Ink text                               |
| card        | 0.995 0.002 235  | Panels, tables                         |
| primary     | 0.42 0.085 215   | Deep teal: primary buttons, active nav |
| accent      | 0.93 0.03 205    | Row hover, selected tint               |
| muted       | 0.955 0.007 235  | Table headers, zebra, footer           |
| destructive | 0.52 0.2 25      | High risk, escalated, errors           |
| warning     | 0.8 0.15 80      | Medium risk, conflicts, 待审           |
| success     | 0.5 0.12 155     | Low risk, approved, 已通过             |
| info        | 0.52 0.13 255    | Pending/in-progress (`--info`, CSS only) |
| sidebar     | 0.24 0.035 245   | Dark ink navigation rail               |

## Typography

- Display: Space Grotesk — page titles, KPI numbers (CJK falls back to PingFang SC / Microsoft YaHei / Noto Sans SC)
- Body: DM Sans — UI text, tables; Mono: Geist Mono — IDs, JIDs, counts via `.num`
- Scale: page title `text-xl font-display font-semibold`, h2 `text-base font-semibold`, label `text-xs uppercase tracking-wider text-muted-foreground`, body `text-sm`, KPI `text-3xl font-display num`

## Elevation & Depth

Flat layered paper: 1px borders carry hierarchy, `shadow-subtle` on cards, `shadow-elevated` only for popovers/dialogs.

## Structural Zones

| Zone    | Background                    | Border      | Notes                                              |
| ------- | ----------------------------- | ----------- | -------------------------------------------------- |
| Sidebar | `bg-sidebar` dark ink         | `border-r sidebar-border` | 10 nav items, active = sidebar-accent + teal rail; mobile = drawer |
| Header  | `bg-card`                     | `border-b`  | Page title, partial-export button always visible   |
| Content | `bg-background`, cards `bg-card` | —        | Sections alternate card / `bg-muted/40` strips     |
| Footer  | `bg-muted/40`                 | `border-t`  | Read-only / de-identified / no-send notice         |

## Spacing & Rhythm

Dense: page padding p-4 md:p-6, section gap 16px, table cells px-3 py-2, base font 15px.

## Component Patterns

- Buttons: radius 6px, solid primary for main action, outline for secondary, destructive only for rollback/reject
- Cards: `rounded-lg border bg-card shadow-subtle`, optional `rail-high|mid|low|info` left risk rail
- Badges: `rounded-sm text-xs px-1.5 py-0.5` using `.badge-risk-high|mid|low`, `.badge-status-approved|pending|expired|escalated`
- Tables: `.table-dense` in `overflow-x-auto`; on mobile collapse to stacked cards
- Risk mapping: 高=destructive, 中=warning, 低=success, 待审=info, 过期=muted
- Spec tables (读取格式标准 v1, 导入报告): `.table-spec` — sticky `bg-secondary` header, ruled columns, zebra rows, inside `overflow-auto max-h-[70vh]`
- Conformance: `.badge-conform-full` 符合=success, `-partial` 部分符合=warning, `-none` 不符合=destructive, `-unknown` 未检测=dashed muted
- Field tags: `.tag-required` 必填 solid ink, `.tag-optional` 选填 outline; synonyms/表头别名 as `.chip-alias` mono chips
- Fill rate: `.meter-track` + `.meter-fill-good|mid|low` (≥90% / 50–89% / <50%) with `.num` percent right-aligned
- Masked sample values in `font-mono text-muted-foreground`
- Banners: `.notice-offline` (后台不可用, amber rail, rounded-md px-3 py-2 text-sm) above page content; `.notice-issues` (问题汇总, red rail) atop import report
- Standard page is read-only reference: 13-table list (left, badge per row) + spec detail (right); stacks on mobile

## Motion

- Entrance: `animate-fade-up` 0.35s on page content, no stagger over 3 items
- Hover: `transition-smooth` row tint and button color 0.3s
- Decorative: none

## Constraints

- Chinese UI copy; never rely on color alone, always pair badge with text label
- Use only tokens/utilities; no raw hex or arbitrary colors
- Light theme default; dark tokens defined but optional
- Mobile: sidebar becomes drawer, tables scroll horizontally or stack

## Signature Detail

Tinted risk badges plus a 3px left risk rail on rows, tabular mono numerals for all counts and IDs.
