import type { Pool } from 'pg';

/** What a query needs: the pool itself, or a client checked out of it for a transaction. */
export type Queryable = Pick<Pool, 'query'>;
