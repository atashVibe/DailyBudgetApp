# Collections

## families: finance setup fields

- dailyBudget: the independent Daily Expenses daily rate
- budgetTrackingStartDate: optional `YYYY-MM-DD` confirmed explicitly by a current
  family admin. Shared by the family; absent/invalid means allowance is Not Set.
  Never inferred from creation, installation, first entry or migration. Earlier
  dates can be chosen explicitly; only this field changes when editing it.
- setup.dailyAreaId: stable budget-area document ID
- setup.dailyAreaSeeded: idempotent seeding/adoption marker
- setup.dailyAreaRevision: initialization revision used to reload stale area queries
- setup.incomeSources: optional array of named monthly amounts; `[]` or absent
  means no plan, while a source with `monthlyAmount: 0` is explicitly entered zero
- setup.businessAreaId: optional existing user-named custom area

## budgetAreas

Fields:

- id
- familyId
- name
- isDefault (transaction-entry preference)
- isDailyExpenses (optional daily-role marker for new/adopted records)
- isArchived
- createdBy
- createdAt

## categories

Fields:

- id
- familyId
- budgetAreaId
- name
- type
- isArchived
- createdBy
- createdAt

Category types:

- expense
- income
- refund
- cashback

## entries

Fields:

- id
- familyId
- userId
- amount
- budgetAreaId
- categoryId
- type
- note
- date
- createdAt
