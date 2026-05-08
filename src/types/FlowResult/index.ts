export type FlowResult<T = unknown> =
	| { readonly ok: true; readonly data: T; readonly reason?: never }
	| {
			readonly ok: false;
			readonly data?: never;
			readonly reason: string;
			readonly error?: unknown;
	  };
