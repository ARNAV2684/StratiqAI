import { Inngest } from 'inngest';

/** The one Inngest client for every background job (DEC-06). */
export const inngest = new Inngest({ id: 'stratiqai' });
