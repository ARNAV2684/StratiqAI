-- ADR-0101 (rules 2026.12.05-1): projected runway gains the status `cash_flow_positive` (cash never reaches
-- zero in the 24 months and net burn turns negative; Cash-Flow Projection Logic Spec section 5). A saved
-- what-if line may hold it like the other three statuses. The list is otherwise unchanged: the new
-- over-cap flags are never saved for the what-if (its rates are the founder's own).
-- packages/db/src/decisions/index.ts (CUSTOM_RESULT_METRICS) must match this list; its test reads the
-- latest migration that sets the constraint.
alter table public.engine_results drop constraint engine_results_custom_forecast_only;

alter table public.engine_results add constraint engine_results_custom_forecast_only check (
  scenario <> 'custom'
  or metric in (
    'growth_revenue_raw',
    'growth_cost_raw',
    'projected_runway_month',
    'projected_runway_months_from_now',
    'lowest_projected_balance',
    'lowest_projected_balance_month',
    'cash_flow_positive_month',
    'forecast_cash_revenue',
    'forecast_cash_burn',
    'forecast_net_burn',
    'forecast_ending_cash',
    'forecast_revenue_rate_used',
    'forecast_cost_rate_used',
    'forecast_revenue_capped',
    'forecast_cost_capped',
    'forecast_hire_cost',
    'projected_runway_status:runs_out',
    'projected_runway_status:more_than_24_months',
    'projected_runway_status:out_of_cash_now',
    'projected_runway_status:cash_flow_positive'
  )
);
