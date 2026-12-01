// Every GraphQL query the screens use. One query per screen, asking for exactly the fields that
// screen shows. Compare with REST, where the server decides what each endpoint returns.
//
// Ids inside a group (paid_by, member_id, from_member_id, …) are MEMBER ids.
// Each group query asks for my_member_id, so a screen knows which member is "you".

const ACTIVITY_FIELDS = `
  fragment ActivityFields on Activity {
    id
    type
    created_at
    data
    actor { id name }
  }`;

const EXPENSE_FIELDS = `
  fragment ExpenseFields on Expense {
    id group_id description amount_paise paid_by split_type category date note
    created_at updated_at
    creator { id name }
    splits { member_id amount_paise shares }
  }`;

const PEOPLE = `
  my_member_id
  members { id name joined }
  past_members { id name }`;

/** Home: invites for me, my groups, overall balance and recent activity in ONE request. */
export const HOME_SCREEN = `
  query HomeScreen {
    my_invites {
      member_id
      name
      added_by { id name }
      group { id name kind member_count }
    }
    groups { id name kind member_count my_balance_paise total_spent_paise last_activity_at }
    my_balance { owed_to_me_paise i_owe_paise net_paise groups_owed groups_owe }
    recent_activity(limit: 10) {
      ...ActivityFields
      group { id name }
    }
  }
  ${ACTIVITY_FIELDS}`;

/** Laptop sidebar: the same groups, but only the fields it shows. */
export const SIDEBAR_GROUPS = `
  query SidebarGroups {
    groups { id name kind my_balance_paise total_spent_paise }
  }`;

/** Group screen: header, members, expenses and payments together. */
export const GROUP_SCREEN = `
  query GroupScreen($id: Int!) {
    group(id: $id) {
      id name kind my_role my_member_id my_balance_paise total_spent_paise
      members { id name upi_id role joined balance_paise }
      past_members { id name }
      expenses {
        id description amount_paise paid_by category date created_at
        splits { member_id amount_paise }
      }
      settlements { id group_id from_member_id to_member_id amount_paise method created_at }
    }
  }`;

/** Activity tab: asked for only when the tab is opened. */
export const GROUP_ACTIVITY = `
  query GroupActivity($id: Int!) {
    group(id: $id) {
      id
      activity(limit: 60) { ...ActivityFields }
    }
  }
  ${ACTIVITY_FIELDS}`;

/** Expense detail: the expense, and its group reached THROUGH the expense (a nested field). */
export const EXPENSE_SCREEN = `
  query ExpenseScreen($id: Int!) {
    expense(id: $id) {
      ...ExpenseFields
      group { id name ${PEOPLE} }
    }
  }
  ${EXPENSE_FIELDS}`;

/** Add / edit form. The @include directive skips the expense when adding a new one. */
export const EXPENSE_FORM = `
  query ExpenseForm($groupId: Int!, $expenseId: Int = 0, $editing: Boolean = false) {
    group(id: $groupId) { id name kind ${PEOPLE} }
    expense(id: $expenseId) @include(if: $editing) { ...ExpenseFields }
  }
  ${EXPENSE_FIELDS}`;

/** Settle up: members (for UPI IDs) and the payment plan. */
export const SETTLE_SCREEN = `
  query SettleScreen($id: Int!) {
    group(id: $id) {
      id name my_role my_member_id
      members { id name upi_id joined }
      past_members { id name }
      balances {
        suggested { from_member_id to_member_id amount_paise }
        pairwise { from_member_id to_member_id amount_paise }
      }
    }
  }`;

/** Members and settings. */
export const MEMBERS_SCREEN = `
  query MembersScreen($id: Int!) {
    group(id: $id) {
      id name kind my_role my_member_id
      members { id user_id name upi_id role joined invite_email balance_paise }
      past_members { id name }
    }
  }`;

/** Join page. Uses the small InviteGroup type, never Group, because you are not a member yet. */
export const INVITE_PREVIEW = `
  query InvitePreview($token: String!) {
    invite(token: $token) {
      status
      expires_at
      invited_by { id name }
      group { id name kind member_count members_preview { id name } }
      open_members { id name }
    }
  }`;

// ── Spending ──
// Kept apart from the group queries on purpose: the groups half must work with a backend that has no spending yet.

/** The one line about spending on the home screen. */
export const HOME_SPENDING = `
  query HomeSpending($month: String!) {
    spending(month: $month) { spent_paise }
    review_queue { id }
  }`;

/** The add-expense form, opened from a payment. */
export const PAYMENT_FOR_FORM = `
  query PaymentForForm($id: Int!) {
    transaction(id: $id) { id merchant amount_paise date category direction linked_expense { id } }
  }`;

const LINE_FIELDS = `
  fragment LineFields on SpendLine {
    key kind date happened_at title category amount_paise direction source status counted why_not
    transaction_id expense_id group_id group_name
  }`;

/** Spending overview: one month, plus what needs a look. */
export const SPENDING_SCREEN = `
  query SpendingScreen($month: String!) {
    spending(month: $month) {
      month spent_paise income_paise group_share_paise previous_paise previous_to_date_paise line_count
      days { date spent_paise }
      by_category { key total_paise count }
      by_merchant { key total_paise count }
      months { month spent_paise income_paise }
      recent { ...LineFields }
    }
    subscriptions { merchant category amount_paise last_on next_on times }
    review_queue { id }
    spend_categories { id label }
    spend_sources { last_import_at gmail { status last_error } }
  }
  ${LINE_FIELDS}`;

/** Every line, with search and filters. */
export const SPEND_LINES = `
  query SpendLines($month: String, $q: String, $category: String, $source: LineSource) {
    spend_lines(month: $month, q: $q, category: $category, source: $source) { ...LineFields }
    spend_categories { id label }
  }
  ${LINE_FIELDS}`;

const TX_FIELDS = `
  fragment TxFields on Transaction {
    id direction amount_paise date happened_at has_time merchant category category_by payment_method
    account_tail reference_id order_id note source status review_reason match_score counted in_totals created_at
  }`;

/** One payment. */
export const TRANSACTION_SCREEN = `
  query TransactionScreen($id: Int!) {
    transaction(id: $id) {
      ...TxFields
      same_shop_count
      seen_in { ...TxFields }
      linked_expense { id description group_id group { id name } }
      linked_settlement { id group_id }
    }
    spend_categories { id label }
    groups { id name member_count my_balance_paise total_spent_paise last_activity_at }
  }
  ${TX_FIELDS}`;

/** The add / edit form for a payment. */
export const TRANSACTION_FORM = `
  query TransactionForm($id: Int = 0, $editing: Boolean = false) {
    transaction(id: $id) @include(if: $editing) { ...TxFields }
    spend_categories { id label }
  }
  ${TX_FIELDS}`;

/** Payments waiting for an answer, each with what it might be the same as. */
export const REVIEW_SCREEN = `
  query ReviewScreen {
    review_queue {
      ...TxFields
      match_transaction { ...TxFields }
      match_expense { id description amount_paise date group { id name } }
      match_settlement { id amount_paise created_at group_id from_member { name } to_member { name } }
    }
    spend_categories { id label }
  }
  ${TX_FIELDS}`;

/** Gmail, import history, remembered categories and my own categories. */
export const SOURCES_SCREEN = `
  query SourcesScreen {
    spend_sources {
      imported_count
      gmail { email status connected_at last_sync_at last_error }
      imports { id source created_at status added joined already review unread ignored undone }
      rules { id merchant category }
    }
    spend_categories { id label }
  }`;
