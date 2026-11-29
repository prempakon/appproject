# Worker pack: jobs, queues, CLIs, scheduled tasks

- **Unit.** Job, command, handler; where one lives and how it is registered.
- **Retries and idempotency.** What may run twice; backoff; dead letters.
- **Scheduling.** Cron, queue, trigger; time zone.
- **Inputs and outputs.** Payload format and versioning.
- **Concurrency.** May two workers take the same job; lock, lease or
  unique key.
- **Timeouts and shutdown.** Longest a job may run; what a job does when
  the process is told to stop.
- **Transactions.** A job that writes and then hands work on: outbox or
  direct, and what happens when the hand-off fails.
- **Observability.** Metrics, how a failure reaches a person (logging is
  in common).
- **Template shows.** A job with its retry, its idempotency guard, a
  timeout, and a test that runs it against a real queue or database.
