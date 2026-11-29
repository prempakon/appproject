# API pack: HTTP/JSON, gRPC or similar

- **Response shape.** Single item, list, empty; envelope or bare.
- **Field naming and formats.** camelCase or snake_case in JSON; dates as
  ISO 8601, with or without zone; money as integer, decimal string or
  object; ids as string or number.
- **Query params.** Names for filter, sort, search and paging; how several
  values are passed.
- **Error body.** Shape (RFC 9457 problem+json or own), code format, where
  codes are declared, validation details.
- **Status codes.** 400 vs 422 for validation; 409 for conflicts; 404 vs 403
  for things the caller may not see.
- **Paging.** Offset or cursor, default and maximum size, total or not, how
  a bad value is answered.
- **Auth at the edge.** How a route applies the permission model from
  common; which routes are public (one visible list).
- **Audit.** Which changes are recorded, by whom, where.
- **Data ownership.** Which unit owns which table; may a unit read another's
  tables; foreign keys across units.
- **Migrations.** Tool, file naming that does not collide across branches,
  up/down pairs, generated or hand-written, who applies them.
- **Tenancy.** One tenant or many; column and filter, or schema, or row-level
  security.
- **Deleting and concurrent edits.** Soft or hard delete; optimistic locking.
- **Idempotency and retries.** Which writes may be retried; keys.
- **Versioning.** URL, header, or never-break; what counts as breaking.
- **Real-time.** WebSocket, SSE or polling; message format.
- **Health.** Liveness and readiness endpoints.
- **Transactions.** Which layer opens one; a transaction never spans a call
  to an outside service.
- **Outbound calls.** Where clients for outside services live (an adapter,
  never the domain); timeouts and retries; how their errors map to ours.
- **Side effects after a write.** Events, email, messages: outbox or sent
  directly; what happens when sending fails after the write committed.
- **Files.** Upload limits and types, where files are stored, how they are
  served (signed URLs or proxied).
- **Invariants the database must hold.** What may never be true across rows
  (two bookings for one resource at one time, a negative balance): enforce it
  with a constraint or a transaction, not only a read-then-write in code, or
  a second process breaks it.
- **Template shows.** Create, read, list, update, a state change; input
  validation and the error it answers; database access with a test against
  a real database; a route that needs sign-in.
