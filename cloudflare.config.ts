import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "forgnote",
		compatibilityDate: "2026-11-23",
		entrypoint,
		observability: {
			enabled: true,
			logs: {
				enabled: true,
			},
			traces: {
				enabled: true,
			},
			issues: {
				enabled: true,
			},
		},
		triggers: [
			triggers.scheduled({
				schedule: "0 * * * *",
			}),
		],
		env: {
			DB: bindings.d1({
				name: "forgnote-db",
				id: "379b4c4d-c4ff-414f-9cd9-ab61be01775a",
			}),
			ADMIN_PATH: bindings.secret(),
			ADMIN_PASSWORD: bindings.secret(),
		},
	},
});
