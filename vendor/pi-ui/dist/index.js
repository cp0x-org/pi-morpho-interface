import { t as e } from "./menu-BcI_rNGz.mjs";
import { a as t, i as n, n as r, o as i, r as a, s as o, t as s } from "./tokens-s3T2YOgm.mjs";
import { Fragment as c, jsx as l, jsxs as u } from "react/jsx-runtime";
import { useEffect as d, useId as f, useLayoutEffect as p, useRef as m, useState as h, useSyncExternalStore as g } from "react";
import { createPortal as _ } from "react-dom";
import * as v from "@radix-ui/react-dialog";
import { Drawer as y } from "vaul";
// src/ui/cx.ts
function b(...e) {
	return e.filter(Boolean).join(" ");
}
var x = {
	text: "_text_ej84c_2",
	balance: "_balance_ej84c_8",
	balanceCents: "_balanceCents_ej84c_13",
	hero: "_hero_ej84c_18",
	title: "_title_ej84c_24",
	amount: "_amount_ej84c_29",
	listTitle: "_listTitle_ej84c_34",
	body: "_body_ej84c_39",
	bodyStrong: "_bodyStrong_ej84c_44",
	small: "_small_ej84c_49",
	meta: "_meta_ej84c_54",
	caps: "_caps_ej84c_59",
	tag: "_tag_ej84c_65",
	tabular: "_tabular_ej84c_72",
	lines1: "_lines1_ej84c_77",
	lines2: "_lines2_ej84c_86",
	selectable: "_selectable_ej84c_95"
}, S = {
	balance: x.balance,
	balanceCents: x.balanceCents,
	hero: x.hero,
	title: x.title,
	amount: x.amount,
	listTitle: x.listTitle,
	body: x.body,
	bodyStrong: x.bodyStrong,
	small: x.small,
	meta: x.meta,
	caps: x.caps,
	tag: x.tag
};
function C({ variant: e = "body", color: t, weight: n, tabular: r, lines: i, selectable: a, as: o = "span", className: s, style: c, ...u }) {
	return /* @__PURE__ */ l(o, {
		...u,
		className: b(x.text, S[e], r && x.tabular, i === 1 && x.lines1, i === 2 && x.lines2, a && x.selectable, s),
		style: t || n ? {
			color: t,
			fontWeight: n,
			...c
		} : c
	});
}
// src/ui/Icon.tsx
var w = (e) => ({
	fill: e,
	stroke: "none"
}), T = {
	arrowRight: () => /* @__PURE__ */ l("path", { d: "M4 12 H19 M13.5 6.5 L19 12 L13.5 17.5" }),
	back: () => /* @__PURE__ */ l("path", { d: "M15 4.5 L7.5 12 L15 19.5" }),
	chevronDown: () => /* @__PURE__ */ l("path", { d: "M6 9 L12 15 L18 9" }),
	chevronRight: () => /* @__PURE__ */ l("path", { d: "M9 5 L16 12 L9 19" }),
	close: () => /* @__PURE__ */ l("path", { d: "M6 6 L18 18 M18 6 L6 18" }),
	check: () => /* @__PURE__ */ l("path", { d: "M5 12.5 L10 17.5 L19 7" }),
	search: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("circle", {
		cx: "10.5",
		cy: "10.5",
		r: "6.75"
	}), /* @__PURE__ */ l("path", { d: "M15.5 15.5 L20.5 20.5" })] }),
	scan: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("path", { d: "M3.5 9 V7 a3.5 3.5 0 0 1 3.5 -3.5 H9 M15 3.5 H17 a3.5 3.5 0 0 1 3.5 3.5 V9 M20.5 15 V17 a3.5 3.5 0 0 1 -3.5 3.5 H15 M9 20.5 H7 a3.5 3.5 0 0 1 -3.5 -3.5 V15" }), /* @__PURE__ */ l("rect", {
		x: "8",
		y: "8",
		width: "8",
		height: "8",
		rx: "2.5"
	})] }),
	scanLine: () => /* @__PURE__ */ l("path", { d: "M3.5 9 V7 a3.5 3.5 0 0 1 3.5 -3.5 H9 M15 3.5 H17 a3.5 3.5 0 0 1 3.5 3.5 V9 M20.5 15 V17 a3.5 3.5 0 0 1 -3.5 3.5 H15 M9 20.5 H7 a3.5 3.5 0 0 1 -3.5 -3.5 V15 M3.5 12 H20.5" }),
	gear: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("path", { d: "M18.85 9.79 L21.41 10.09 L21.41 13.91 L18.85 14.21 L18.41 15.28 L20.00 17.30 L17.30 20.00 L15.28 18.41 L14.21 18.85 L13.91 21.41 L10.09 21.41 L9.79 18.85 L8.72 18.41 L6.70 20.00 L4.00 17.30 L5.59 15.28 L5.15 14.21 L2.59 13.91 L2.59 10.09 L5.15 9.79 L5.59 8.72 L4.00 6.70 L6.70 4.00 L8.72 5.59 L9.79 5.15 L10.09 2.59 L13.91 2.59 L14.21 5.15 L15.28 5.59 L17.30 4.00 L20.00 6.70 L18.41 8.72 Z" }), /* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "12",
		r: "3"
	})] }),
	send: () => /* @__PURE__ */ l("path", { d: "M12 20 V5 M6 11 L12 5 L18 11" }),
	receive: () => /* @__PURE__ */ l("path", { d: "M12 4 V19 M6 13 L12 19 L18 13" }),
	swap: () => /* @__PURE__ */ l("path", { d: "M4 8 H18.5 M14.5 4 L18.5 8 L14.5 12 M20 16 H5.5 M9.5 12 L5.5 16 L9.5 20" }),
	flip: () => /* @__PURE__ */ l("path", { d: "M8 4 V19.5 M4.5 16 L8 19.5 L11.5 16 M16 20 V4.5 M12.5 8 L16 4.5 L19.5 8" }),
	plus: () => /* @__PURE__ */ l("path", { d: "M12 4.5 V19.5 M4.5 12 H19.5" }),
	external: () => /* @__PURE__ */ l("path", { d: "M7 17 L17 7 M9 7 H17 V15" }),
	refresh: () => /* @__PURE__ */ l("path", { d: "M19 12 A7 7 0 1 1 16.95 7.05 M17.5 3.5 V7.5 H13.5" }),
	copy: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("rect", {
		x: "8.5",
		y: "8.5",
		width: "11.5",
		height: "11.5",
		rx: "3.5"
	}), /* @__PURE__ */ l("path", { d: "M15.5 4.5 H8 a3.5 3.5 0 0 0 -3.5 3.5 V15.5" })] }),
	share: () => /* @__PURE__ */ l("path", { d: "M12 15 V4 M7.5 8.5 L12 4 L16.5 8.5 M4.5 14 V16.5 a3.5 3.5 0 0 0 3.5 3.5 H16 a3.5 3.5 0 0 0 3.5 -3.5 V14" }),
	import: () => /* @__PURE__ */ l("path", { d: "M12 3.5 V14 M7.5 9.5 L12 14 L16.5 9.5 M4.5 20 H19.5" }),
	lock: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("rect", {
		x: "5",
		y: "10.5",
		width: "14",
		height: "10",
		rx: "3.5"
	}), /* @__PURE__ */ l("path", { d: "M8 10.5 V8 a4 4 0 0 1 8 0 V10.5" })] }),
	cloud: () => /* @__PURE__ */ l("path", { d: "M7 18.5 H17 a4 4 0 0 0 0.6 -7.95 A5.5 5.5 0 0 0 6.9 9.6 A4.5 4.5 0 0 0 7 18.5 Z" }),
	eye: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "12",
		r: "3"
	}), /* @__PURE__ */ l("path", { d: "M2.5 12 C5 7.5 8 5.5 12 5.5 C16 5.5 19 7.5 21.5 12 C19 16.5 16 18.5 12 18.5 C8 18.5 5 16.5 2.5 12 Z" })] }),
	wallet: (e) => /* @__PURE__ */ u(c, { children: [
		/* @__PURE__ */ l("rect", {
			x: "3",
			y: "5.5",
			width: "18",
			height: "13",
			rx: "4"
		}),
		/* @__PURE__ */ l("path", { d: "M3 10 H21" }),
		/* @__PURE__ */ l("circle", {
			cx: "16.5",
			cy: "14.5",
			r: "1.4",
			...w(e)
		})
	] }),
	deals: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("rect", {
		x: "3.5",
		y: "3.5",
		width: "17",
		height: "17",
		rx: "5.5"
	}), /* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "12",
		r: "3.5"
	})] }),
	hubs: (e) => /* @__PURE__ */ u(c, { children: [
		/* @__PURE__ */ l("rect", {
			x: "3.5",
			y: "3.5",
			width: "7",
			height: "7",
			rx: "2.5"
		}),
		/* @__PURE__ */ l("rect", {
			x: "13.5",
			y: "3.5",
			width: "7",
			height: "7",
			rx: "2.5"
		}),
		/* @__PURE__ */ l("rect", {
			x: "3.5",
			y: "13.5",
			width: "7",
			height: "7",
			rx: "2.5"
		}),
		/* @__PURE__ */ l("rect", {
			x: "13.5",
			y: "13.5",
			width: "7",
			height: "7",
			rx: "2.5",
			...w(e)
		})
	] }),
	explore: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "12",
		r: "8.5"
	}), /* @__PURE__ */ l("path", { d: "M3.5 12 H20.5 M12 3.5 C9 7 9 17 12 20.5 C15 17 15 7 12 3.5 Z" })] }),
	profile: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "8",
		r: "4"
	}), /* @__PURE__ */ l("path", { d: "M4.5 20.5 a7.5 7.5 0 0 1 15 0" })] }),
	activity: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "12",
		r: "8.5"
	}), /* @__PURE__ */ l("path", { d: "M12 7.5 V12 L15 14" })] }),
	info: () => /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("circle", {
		cx: "12",
		cy: "12",
		r: "8.5"
	}), /* @__PURE__ */ l("path", { d: "M12 11 V16.5 M12 7.75 V7.8" })] }),
	power: () => /* @__PURE__ */ l("path", { d: "M12 3.5 V12 M7.4 7.1 A7.5 7.5 0 1 0 16.6 7.1" }),
	allChains: (e) => /* @__PURE__ */ u(c, { children: [
		/* @__PURE__ */ l("circle", {
			cx: "7.5",
			cy: "7.5",
			r: "2.5",
			...w(e)
		}),
		/* @__PURE__ */ l("circle", {
			cx: "16.5",
			cy: "7.5",
			r: "2.5",
			...w(e)
		}),
		/* @__PURE__ */ l("circle", {
			cx: "7.5",
			cy: "16.5",
			r: "2.5",
			...w(e)
		}),
		/* @__PURE__ */ l("circle", {
			cx: "16.5",
			cy: "16.5",
			r: "2.5",
			...w(e)
		})
	] }),
	menu: () => /* @__PURE__ */ l("path", { d: "M4 6 H20 M4 12 H20 M4 18 H20" })
}, E = Object.keys(T);
function D({ name: e, size: t = 24, color: n = "currentColor", className: r }) {
	return /* @__PURE__ */ l("svg", {
		width: t,
		height: t,
		viewBox: "0 0 24 24",
		fill: "none",
		stroke: n,
		strokeWidth: t <= 12 ? 3 : 2.6,
		strokeLinecap: "butt",
		strokeLinejoin: "round",
		className: r,
		"aria-hidden": "true",
		focusable: "false",
		children: T[e](n)
	});
}
var ee = {
	spinner: "_spinner_9834k_2",
	spin: "_spin_9834k_2"
};
// src/ui/Spinner.tsx
function O({ size: e = 20, color: t = "var(--accent)", label: n }) {
	return /* @__PURE__ */ l("span", {
		className: ee.spinner,
		style: {
			width: e,
			height: e,
			color: t
		},
		...n ? {
			role: "status",
			"aria-label": n
		} : { "aria-hidden": !0 }
	});
}
var k = {
	button: "_button_imigy_2",
	h54: "_h54_imigy_28",
	h48: "_h48_imigy_32",
	h40: "_h40_imigy_35",
	primary: "_primary_imigy_39",
	secondary: "_secondary_imigy_42",
	ghost: "_ghost_imigy_48",
	block: "_block_imigy_54",
	link: "_link_imigy_60",
	label: "_label_imigy_65",
	loading: "_loading_imigy_84",
	iconButton: "_iconButton_imigy_90",
	flat: "_flat_imigy_126"
}, A = {
	primary: "var(--on-accent)",
	secondary: "var(--ink)",
	ghost: "var(--ink2)"
};
function te({ title: e, kind: t = "primary", height: n = 48, icon: r, iconPosition: i = "right", loading: a = !1, block: o, disabled: s, className: c, type: d = "button", ...f }) {
	let p = a ? /* @__PURE__ */ l(O, {
		size: 16,
		color: A[t]
	}) : r ? /* @__PURE__ */ l(D, {
		name: r,
		size: 16
	}) : null;
	return /* @__PURE__ */ u("button", {
		...f,
		type: d,
		disabled: s || a,
		"aria-busy": a || void 0,
		className: b(k.button, k[t], k[`h${n}`], o && k.block, a && k.loading, c),
		children: [
			(i === "left" || a) && p,
			/* @__PURE__ */ l("span", {
				className: k.label,
				children: e
			}),
			i === "right" && !a && p
		]
	});
}
function ne({ title: e, kind: t = "secondary", height: n = 48, icon: r = "external", block: i, className: a, ...o }) {
	return /* @__PURE__ */ u("a", {
		...o,
		target: "_blank",
		rel: "noopener noreferrer",
		className: b(k.button, k[t], k[`h${n}`], i && k.block, k.link, a),
		children: [/* @__PURE__ */ l("span", {
			className: k.label,
			children: e
		}), /* @__PURE__ */ l(D, {
			name: r,
			size: 16
		})]
	});
}
function j({ icon: e, size: t = 36, iconSize: n = 18, iconColor: r, variant: i = "raised", className: a, style: o, type: s = "button", ...c }) {
	return /* @__PURE__ */ l("button", {
		...c,
		type: s,
		className: b(k.iconButton, i === "flat" && k.flat, a),
		style: {
			width: t,
			height: t,
			...o
		},
		children: /* @__PURE__ */ l(D, {
			name: e,
			size: n,
			color: r
		})
	});
}
var M = {
	card: "_card_177rl_2",
	glass: "_glass_177rl_9",
	dark: "_dark_177rl_27",
	divider: "_divider_177rl_31",
	vertical: "_vertical_177rl_39"
};
// src/ui/Surface.tsx
function re({ padding: e = 14, className: t, style: n, ...r }) {
	return /* @__PURE__ */ l("div", {
		...r,
		className: b(M.card, t),
		style: {
			padding: e,
			...n
		}
	});
}
function ie({ dark: e, className: t, ...n }) {
	return /* @__PURE__ */ l("div", {
		...n,
		className: b(M.glass, e && M.dark, t)
	});
}
function ae({ vertical: e, inset: t, className: n, style: r }) {
	return /* @__PURE__ */ l("div", {
		"aria-hidden": "true",
		className: b(M.divider, e && M.vertical, n),
		style: t ? {
			marginInline: t,
			...r
		} : r
	});
}
var N = {
	field: "_field_b8xl1_3",
	frame: "_frame_b8xl1_10",
	address: "_address_b8xl1_28",
	withTrailing: "_withTrailing_b8xl1_32",
	valid: "_valid_b8xl1_36",
	invalid: "_invalid_b8xl1_40",
	input: "_input_b8xl1_44",
	leading: "_leading_b8xl1_70",
	trailing: "_trailing_b8xl1_71",
	amount: "_amount_b8xl1_80",
	amountInvalid: "_amountInvalid_b8xl1_104",
	amountText: "_amountText_b8xl1_109",
	amountEmpty: "_amountEmpty_b8xl1_124"
}, oe = {
	neutral: void 0,
	valid: N.valid,
	invalid: N.invalid
};
function se({ label: e, error: t, trailing: n, leading: r, hint: i, hintColor: a, tone: o = "neutral", frame: s = "field", id: c, className: d, ...p }) {
	let m = f(), h = c ?? m, g = `${h}-note`, _ = t ? /* @__PURE__ */ l(C, {
		as: "p",
		id: g,
		variant: "meta",
		color: "var(--red)",
		selectable: !0,
		children: t
	}) : i ? /* @__PURE__ */ l(C, {
		as: "p",
		id: g,
		variant: "meta",
		color: a ?? "var(--dim)",
		children: i
	}) : null;
	return /* @__PURE__ */ u("div", {
		className: N.field,
		children: [
			e ? /* @__PURE__ */ l("label", {
				htmlFor: h,
				children: /* @__PURE__ */ l(C, {
					variant: "caps",
					color: "var(--dim)",
					children: e
				})
			}) : null,
			/* @__PURE__ */ u("div", {
				className: b(N.frame, s === "address" && N.address, n != null && N.withTrailing, oe[t ? "invalid" : o]),
				children: [
					r == null ? null : /* @__PURE__ */ l("span", {
						className: N.leading,
						children: r
					}),
					/* @__PURE__ */ l("input", {
						autoComplete: "off",
						autoCorrect: "off",
						autoCapitalize: "none",
						spellCheck: !1,
						...p,
						id: h,
						className: b(N.input, d),
						"aria-invalid": t || o === "invalid" ? !0 : void 0,
						"aria-describedby": _ ? g : p["aria-describedby"]
					}),
					n == null ? null : /* @__PURE__ */ l("span", {
						className: N.trailing,
						children: n
					})
				]
			}),
			_
		]
	});
}
function ce({ invalid: e, className: t, placeholder: n = "0", style: r, ...i }) {
	let a = P(String(i.value ?? ""));
	return /* @__PURE__ */ l("input", {
		autoComplete: "off",
		autoCorrect: "off",
		spellCheck: !1,
		...i,
		type: "text",
		inputMode: "decimal",
		placeholder: n,
		"aria-invalid": e || void 0,
		className: b(N.amount, e && N.amountInvalid, t),
		style: {
			...r,
			...le(a)
		}
	});
}
function P(e) {
	let t = e.length;
	return t <= 10 ? {
		size: 25,
		tracking: -.8
	} : t <= 14 ? {
		size: 21,
		tracking: -.7
	} : {
		size: 18,
		tracking: -.6
	};
}
var le = (e) => ({
	fontSize: `min(${e.size}px, ${(e.size / 3.75).toFixed(2)}vw)`,
	letterSpacing: e.tracking
});
function ue({ value: e, className: t, ...n }) {
	let r = e ?? "0", i = P(r);
	return /* @__PURE__ */ l("span", {
		...n,
		className: b(N.amountText, e === null && N.amountEmpty, t),
		style: le(i),
		children: r
	});
}
var de = {
	track: "_track_1ps3u_2",
	knob: "_knob_1ps3u_24"
};
// src/ui/Switch.tsx
function fe({ checked: e, onChange: t, disabled: n, ...r }) {
	return /* @__PURE__ */ l("button", {
		...r,
		type: "button",
		role: "switch",
		"aria-checked": e,
		disabled: n,
		className: de.track,
		onClick: () => t(!e),
		children: /* @__PURE__ */ l("span", {
			className: de.knob,
			"aria-hidden": "true"
		})
	});
}
var F = {
	skeleton: "_skeleton_1ksb8_3",
	breathe: "_breathe_1ksb8_1",
	review: "_review_1ksb8_27",
	row: "_row_1ksb8_33",
	footer: "_footer_1ksb8_44"
};
// src/ui/Skeleton.tsx
function I({ width: e = "100%", height: t = 14, radius: n = 8, style: r }) {
	return /* @__PURE__ */ l("span", {
		"aria-hidden": "true",
		className: F.skeleton,
		style: {
			width: e,
			height: t,
			borderRadius: n,
			...r
		}
	});
}
function pe({ rows: e = 5, label: t }) {
	return /* @__PURE__ */ u("div", {
		className: F.review,
		"data-testid": "review-loading",
		role: "status",
		children: [Array.from({ length: e }, (e, t) => /* @__PURE__ */ u("div", {
			className: F.row,
			children: [/* @__PURE__ */ l(I, {
				width: t % 2 ? 72 : 88,
				height: 12
			}), /* @__PURE__ */ l(I, {
				width: t % 3 == 0 ? 120 : 96,
				height: 14
			})]
		}, t)), /* @__PURE__ */ u("div", {
			className: F.footer,
			children: [/* @__PURE__ */ l(O, { color: "var(--muted)" }), /* @__PURE__ */ l(C, {
				variant: "meta",
				color: "var(--muted)",
				children: t
			})]
		})]
	});
}
var L = {
	wrap: "_wrap_doceg_5",
	tip: "_tip_doceg_9",
	tipIn: "_tipIn_doceg_1",
	delayed: "_delayed_doceg_33"
}, R = 8, z = 8;
function me(e, t, n, r = "top") {
	let i = {
		top: e.top - R - z,
		bottom: n.height - e.bottom - R - z
	}, a = r === "top" ? "bottom" : "top", o = (e) => i[e] >= t.height, s = o(r) || !o(a) && i[r] >= i[a] ? r : a, c = (e.left + e.right) / 2 - t.width / 2, l = Math.max(z, Math.min(c, n.width - z - t.width));
	return {
		left: Math.round(l),
		top: Math.round(s === "top" ? e.top - R - t.height : e.bottom + R),
		side: s
	};
}
var he = () => typeof window.matchMedia != "function" || window.matchMedia("(hover: hover)").matches;
function B({ content: e, children: t, side: n = "top", className: r }) {
	let i = f(), a = m(null), o = m(null), [s, c] = h(!1), [d, g] = h(!1), v = s || d;
	return p(() => {
		if (!v) return;
		let e = () => {
			let e = o.current, t = a.current;
			if (!e || !t) return;
			let r = document.documentElement, i = me(t.getBoundingClientRect(), {
				width: e.offsetWidth,
				height: e.offsetHeight
			}, {
				width: r.clientWidth,
				height: r.clientHeight
			}, n);
			e.style.left = `${i.left}px`, e.style.top = `${i.top}px`, e.dataset.side = i.side;
		};
		e();
		let t = () => {
			c(!1), e();
		};
		return window.addEventListener("scroll", t, !0), window.addEventListener("resize", t), () => {
			window.removeEventListener("scroll", t, !0), window.removeEventListener("resize", t);
		};
	}, [
		v,
		n,
		e
	]), /* @__PURE__ */ u("span", {
		ref: a,
		className: b(L.wrap, r),
		"aria-describedby": i,
		onPointerEnter: (e) => {
			e.pointerType !== "touch" && he() && c(!0);
		},
		onPointerLeave: () => c(!1),
		onFocus: () => g(!0),
		onBlur: (e) => {
			e.relatedTarget instanceof Node && a.current?.contains(e.relatedTarget) || g(!1);
		},
		children: [
			t,
			/* @__PURE__ */ l("span", {
				role: "tooltip",
				id: i,
				hidden: !0,
				children: e
			}),
			v ? _(/* @__PURE__ */ l("span", {
				ref: o,
				className: b(L.tip, s && !d && L.delayed),
				"aria-hidden": "true",
				children: e
			}), document.body) : null
		]
	});
}
var ge = {
	tag: "_tag_1tdm6_2",
	accent: "_accent_1tdm6_16",
	green: "_green_1tdm6_20",
	muted: "_muted_1tdm6_24",
	amber: "_amber_1tdm6_28",
	red: "_red_1tdm6_32"
};
// src/ui/Tag.tsx
function _e({ children: e, tone: t, title: n }) {
	let r = /* @__PURE__ */ l("span", {
		className: b(ge.tag, ge[t]),
		children: e
	});
	return n ? /* @__PURE__ */ l(B, {
		content: n,
		children: r
	}) : r;
}
var ve = {
	best: {
		tone: "accent",
		label: "Best"
	},
	fastest: {
		tone: "green",
		label: "Fastest"
	},
	contracts: {
		tone: "green",
		label: "On-chain"
	},
	node: {
		tone: "accent",
		label: "Node"
	},
	api: {
		tone: "muted",
		label: "API"
	},
	warning: {
		tone: "amber",
		label: "Check"
	}
};
function ye({ kind: e, children: t, title: n }) {
	let r = ve[e];
	return /* @__PURE__ */ l(_e, {
		tone: r.tone,
		title: n,
		children: t ?? r.label
	});
}
// src/ui/breakpoint.ts
var be = "(min-width: 640px)", xe = "(min-width: 1024px)", Se = () => typeof window < "u" && typeof window.matchMedia == "function";
function Ce() {
	return !Se() || window.matchMedia(xe).matches ? "desktop" : window.matchMedia(be).matches ? "tablet" : "phone";
}
function we(e) {
	if (!Se()) return () => {};
	let t = [window.matchMedia(be), window.matchMedia(xe)];
	for (let n of t) n.addEventListener("change", e);
	return () => {
		for (let n of t) n.removeEventListener("change", e);
	};
}
function V() {
	return g(we, Ce, () => "desktop");
}
var H = { srOnly: "_srOnly_1i8rd_2" }, U = {
	overlay: "_overlay_1io6x_3",
	dialog: "_dialog_1io6x_10",
	drawer: "_drawer_1io6x_26",
	body: "_body_1io6x_37",
	flush: "_flush_1io6x_45",
	dialogFull: "_dialogFull_1io6x_54",
	dialogIn: "_dialogIn_1io6x_1",
	dialogOut: "_dialogOut_1io6x_1",
	drawerIn: "_drawerIn_1io6x_1",
	drawerOut: "_drawerOut_1io6x_1",
	fadeIn: "_fadeIn_1io6x_1",
	fadeOut: "_fadeOut_1io6x_1",
	bottom: "_bottom_1io6x_111",
	full: "_full_1io6x_125",
	tall: "_tall_1io6x_128",
	half: "_half_1io6x_131",
	grabber: "_grabber_1io6x_135"
};
// src/ui/Sheet.tsx
function Te(e, t) {
	return (n) => {
		!n && !e && t();
	};
}
function Ee() {
	let e = m(null);
	return {
		capture() {
			let t = typeof document < "u" ? document.activeElement : null;
			e.current = t instanceof HTMLElement && t !== document.body ? t : null;
		},
		restore(t) {
			let n = e.current;
			e.current = null, n?.isConnected && (t.preventDefault(), n.focus({ preventScroll: !0 }));
		}
	};
}
function De(e) {
	return V() === "phone" ? /* @__PURE__ */ l(ke, { ...e }) : /* @__PURE__ */ l(Oe, { ...e });
}
function Oe({ open: e, onClose: t, onClosed: n, label: r, locked: i, width: a, placement: o = "dialog", flush: s, initialFocus: c, children: d, ...f }) {
	let p = (e) => {
		i && e.preventDefault();
	}, m = a ? { "--sheet-width": `${a}px` } : void 0, h = Ee();
	return /* @__PURE__ */ l(v.Root, {
		open: e,
		onOpenChange: Te(i, t),
		children: /* @__PURE__ */ u(v.Portal, { children: [/* @__PURE__ */ l(v.Overlay, {
			className: U.overlay,
			"data-testid": "sheet-backdrop"
		}), /* @__PURE__ */ u(v.Content, {
			"data-testid": f["data-testid"],
			"aria-modal": "true",
			"aria-describedby": void 0,
			className: b(U.dialog, o === "drawer" && U.drawer, o === "dialog" && s && U.dialogFull),
			style: m,
			onEscapeKeyDown: p,
			onPointerDownOutside: p,
			onInteractOutside: p,
			onOpenAutoFocus: (e) => {
				h.capture(), c && (e.preventDefault(), c.current?.focus());
			},
			onCloseAutoFocus: (e) => {
				h.restore(e), n?.();
			},
			children: [/* @__PURE__ */ l(v.Title, {
				className: H.srOnly,
				children: r
			}), /* @__PURE__ */ l("div", {
				className: s ? U.flush : U.body,
				children: d
			})]
		})] })
	});
}
function ke({ open: e, onClose: t, onClosed: n, label: r, locked: i, phoneHeight: a = "tall", flush: o, children: s, ...c }) {
	let d = m(null), f = Ee();
	return /* @__PURE__ */ l(y.Root, {
		open: e,
		onOpenChange: Te(i, t),
		dismissible: !i,
		children: /* @__PURE__ */ u(y.Portal, { children: [/* @__PURE__ */ l(y.Overlay, {
			className: U.overlay,
			"data-testid": "sheet-backdrop"
		}), /* @__PURE__ */ u(y.Content, {
			ref: d,
			"data-testid": c["data-testid"],
			"aria-modal": "true",
			"aria-describedby": void 0,
			className: b(U.bottom, U[a]),
			onOpenAutoFocus: (e) => {
				f.capture(), e.preventDefault(), d.current?.focus({ preventScroll: !0 });
			},
			onCloseAutoFocus: (e) => {
				f.restore(e), n?.();
			},
			children: [
				/* @__PURE__ */ l("div", {
					className: U.grabber,
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ l(y.Title, {
					className: H.srOnly,
					children: r
				}),
				/* @__PURE__ */ l("div", {
					className: o ? U.flush : U.body,
					children: s
				})
			]
		})] })
	});
}
var W = {
	header: "_header_yfvdm_2",
	headerIcon: "_headerIcon_yfvdm_9",
	headerText: "_headerText_yfvdm_18",
	headerTitle: "_headerTitle_yfvdm_26",
	tiles: "_tiles_yfvdm_30",
	tile: "_tile_yfvdm_30",
	tileKey: "_tileKey_yfvdm_46",
	tileValueRow: "_tileValueRow_yfvdm_50",
	tileValue: "_tileValue_yfvdm_50",
	facts: "_facts_yfvdm_62",
	fact: "_fact_yfvdm_62",
	factKey: "_factKey_yfvdm_79",
	factValue: "_factValue_yfvdm_83",
	review: "_review_yfvdm_91",
	reviewRow: "_reviewRow_yfvdm_100",
	compact: "_compact_yfvdm_109",
	reviewKey: "_reviewKey_yfvdm_114",
	info: "_info_yfvdm_123",
	reviewValue: "_reviewValue_yfvdm_150",
	reviewValueLine: "_reviewValueLine_yfvdm_162",
	reviewMain: "_reviewMain_yfvdm_171",
	reviewBadge: "_reviewBadge_yfvdm_178",
	right: "_right_yfvdm_182"
}, Ae = {
	green: "var(--green)",
	amber: "var(--amber)",
	red: "var(--red)"
};
function je({ title: e, sub: t, icon: n, onClose: r, onBack: i }) {
	return /* @__PURE__ */ u("div", {
		className: W.header,
		children: [
			i ? /* @__PURE__ */ l(j, {
				icon: "back",
				"aria-label": "Back",
				size: 34,
				iconSize: 15,
				variant: "flat",
				onClick: i,
				"data-testid": "sheet-back"
			}) : null,
			n ? /* @__PURE__ */ l("span", {
				className: W.headerIcon,
				children: n
			}) : null,
			/* @__PURE__ */ u("div", {
				className: W.headerText,
				children: [/* @__PURE__ */ l(C, {
					as: "h2",
					variant: "title",
					lines: 1,
					className: W.headerTitle,
					children: e
				}), t ? /* @__PURE__ */ l(C, {
					variant: "meta",
					color: "var(--muted)",
					lines: 1,
					children: t
				}) : null]
			}),
			r ? /* @__PURE__ */ l(j, {
				icon: "close",
				"aria-label": "Close",
				size: 34,
				iconSize: 15,
				variant: "flat",
				onClick: r,
				"data-testid": "sheet-close"
			}) : null
		]
	});
}
function Me({ tiles: e }) {
	return /* @__PURE__ */ l("div", {
		className: W.tiles,
		children: e.map((e) => /* @__PURE__ */ u("div", {
			className: W.tile,
			children: [/* @__PURE__ */ l(C, {
				variant: "caps",
				color: "var(--muted)",
				className: W.tileKey,
				children: e.k
			}), /* @__PURE__ */ u("div", {
				className: W.tileValueRow,
				children: [/* @__PURE__ */ l(C, {
					weight: 600,
					tabular: !0,
					lines: 1,
					selectable: !0,
					className: W.tileValue,
					color: e.tone ? Ae[e.tone] : void 0,
					children: e.v
				}), e.action]
			})]
		}, e.k))
	});
}
function Ne({ facts: e }) {
	return /* @__PURE__ */ l("dl", {
		className: W.facts,
		children: e.map((e) => /* @__PURE__ */ u("div", {
			className: W.fact,
			children: [/* @__PURE__ */ l("dt", {
				className: W.factKey,
				children: /* @__PURE__ */ l(C, {
					variant: "small",
					color: "var(--muted)",
					children: e.k
				})
			}), /* @__PURE__ */ l("dd", {
				className: W.factValue,
				children: /* @__PURE__ */ l(C, {
					variant: "small",
					selectable: !0,
					children: e.v
				})
			})]
		}, e.k))
	});
}
function Pe({ rows: e, compact: t }) {
	return /* @__PURE__ */ l("dl", {
		className: b(W.review, t && W.compact),
		children: e.map((e) => /* @__PURE__ */ u("div", {
			className: W.reviewRow,
			children: [/* @__PURE__ */ u("dt", {
				className: W.reviewKey,
				children: [/* @__PURE__ */ l(C, {
					variant: "small",
					color: "var(--muted)",
					children: e.k
				}), e.tip ? /* @__PURE__ */ l(B, {
					content: e.tip,
					children: /* @__PURE__ */ l("button", {
						type: "button",
						className: W.info,
						"aria-label": `About ${e.k.toLowerCase()}`,
						children: /* @__PURE__ */ l(D, {
							name: "info",
							size: 13
						})
					})
				}) : null]
			}), /* @__PURE__ */ u("dd", {
				className: W.reviewValue,
				children: [/* @__PURE__ */ u("span", {
					className: W.reviewValueLine,
					children: [
						/* @__PURE__ */ u("span", {
							className: W.reviewMain,
							children: [e.icon, /* @__PURE__ */ l(C, {
								variant: "small",
								tabular: !0,
								selectable: !0,
								color: e.color,
								className: W.right,
								"data-testid": e.testId,
								children: e.v
							})]
						}),
						e.badge ? /* @__PURE__ */ l("span", {
							className: W.reviewBadge,
							children: e.badge
						}) : null,
						e.note ? /* @__PURE__ */ l(C, {
							variant: "meta",
							tabular: !0,
							selectable: !0,
							color: "var(--dim)",
							className: W.right,
							children: e.note
						}) : null
					]
				}), e.sub ? /* @__PURE__ */ l(C, {
					variant: "meta",
					tabular: !0,
					selectable: !0,
					color: "var(--dim)",
					className: W.right,
					children: e.sub
				}) : null]
			})]
		}, e.k))
	});
}
var Fe = {
	chip: "_chip_16pv1_3",
	sm: "_sm_16pv1_25",
	md: "_md_16pv1_35"
};
// src/ui/Chip.tsx
function Ie({ label: e, size: t = "md", className: n, type: r = "button", ...i }) {
	return /* @__PURE__ */ l("button", {
		...i,
		type: r,
		className: b(Fe.chip, Fe[t], n),
		children: e
	});
}
// src/ui/CopyButton.tsx
async function Le(e) {
	try {
		return navigator.clipboard?.writeText ? (await navigator.clipboard.writeText(e), !0) : !1;
	} catch {
		return !1;
	}
}
function Re({ value: e, label: t, size: n = 32, ...r }) {
	let [i, a] = h("idle"), o = m(void 0);
	d(() => () => clearTimeout(o.current), []);
	let s = () => {
		Le(e).then((e) => {
			a(e ? "copied" : "failed"), clearTimeout(o.current), o.current = setTimeout(() => a("idle"), 1600);
		});
	}, f = i === "copied" ? "Copied" : i === "failed" ? "Couldn't copy — select the text instead" : "", p = r["aria-label"] ?? "Copy";
	return /* @__PURE__ */ u(c, { children: [t ? /* @__PURE__ */ l(Ie, {
		label: i === "copied" ? "Copied" : t,
		onClick: s,
		"data-testid": r["data-testid"],
		"aria-label": t === p ? void 0 : p
	}) : /* @__PURE__ */ l(j, {
		icon: i === "copied" ? "check" : "copy",
		iconColor: i === "copied" ? "var(--green)" : i === "failed" ? "var(--red)" : void 0,
		iconSize: n <= 32 ? 15 : 18,
		size: n,
		variant: "flat",
		"aria-label": p,
		onClick: s,
		"data-testid": r["data-testid"]
	}), /* @__PURE__ */ l("span", {
		className: H.srOnly,
		role: "status",
		"aria-live": "polite",
		children: f
	})] });
}
var G = {
	region: "_region_1kh1y_2",
	toast: "_toast_1kh1y_23",
	toastIn: "_toastIn_1kh1y_1",
	dot: "_dot_1kh1y_38",
	green: "_green_1kh1y_46",
	amber: "_amber_1kh1y_49",
	red: "_red_1kh1y_52"
}, K = [], ze = 1, q = /* @__PURE__ */ new Set();
function Be(e) {
	K = e;
	for (let e of q) e();
}
function Ve(e, t = {}) {
	let n = ze++;
	return Be([...K, {
		id: n,
		text: e,
		tone: t.tone ?? "accent"
	}].slice(-3)), setTimeout(() => He(n), t.ms ?? 2400), n;
}
function He(e) {
	K.some((t) => t.id === e) && Be(K.filter((t) => t.id !== e));
}
var Ue = (e) => (q.add(e), () => q.delete(e)), We = () => K;
function Ge() {
	let e = g(Ue, We, We);
	return /* @__PURE__ */ l("div", {
		className: G.region,
		role: "status",
		"aria-live": "polite",
		children: e.map((e) => /* @__PURE__ */ u("div", {
			className: G.toast,
			children: [/* @__PURE__ */ l("span", {
				className: b(G.dot, e.tone !== "accent" && G[e.tone]),
				"aria-hidden": "true"
			}), e.text]
		}, e.id))
	});
}
// src/site-menu/SiteMenu.tsx
var J = {
	target: "_blank",
	rel: "noopener noreferrer"
}, Ke = 160;
function qe(e) {
	let t = `(min-width: ${e + 1}px)`, n = () => typeof window < "u" && typeof window.matchMedia == "function";
	return g((e) => {
		if (!n()) return () => {};
		let r = window.matchMedia(t);
		return r.addEventListener("change", e), () => r.removeEventListener("change", e);
	}, () => !n() || window.matchMedia(t).matches, () => !0);
}
function Je({ open: e }) {
	return /* @__PURE__ */ l("span", {
		className: `nav-dropdown-chevron${e ? " is-open" : ""}`,
		"aria-hidden": "true",
		children: /* @__PURE__ */ l("svg", {
			width: "10",
			height: "6",
			viewBox: "0 0 10 6",
			fill: "none",
			xmlns: "http://www.w3.org/2000/svg",
			children: /* @__PURE__ */ l("path", {
				d: "M1 1L5 5L9 1",
				stroke: "currentColor",
				strokeWidth: "1.5",
				strokeLinecap: "round",
				strokeLinejoin: "round"
			})
		})
	});
}
function Ye({ id: e }) {
	return e === "telegram" ? /* @__PURE__ */ l("svg", {
		width: "20",
		height: "20",
		viewBox: "0 0 24 24",
		fill: "none",
		xmlns: "http://www.w3.org/2000/svg",
		"aria-hidden": "true",
		children: /* @__PURE__ */ l("path", {
			d: "M9.633 14.8632L9.227 19.8558C9.767 19.8558 10.003 19.6218 10.288 19.3378L12.793 16.9498L17.729 20.5378C18.705 21.0858 19.397 20.7978 19.662 19.8838L22.944 5.0838L22.945 5.0818C23.255 3.9318 22.426 3.3458 21.475 3.7098L2.36599 11.0578C1.24299 11.6058 1.26699 12.3938 2.17499 12.7578L7.20799 14.2628L18.392 7.1318C18.973 6.7478 19.505 6.9598 19.068 7.3438L9.633 14.8632Z",
			fill: "currentColor"
		})
	}) : e === "x" ? /* @__PURE__ */ l("svg", {
		width: "18",
		height: "18",
		viewBox: "0 0 24 24",
		fill: "none",
		xmlns: "http://www.w3.org/2000/svg",
		"aria-hidden": "true",
		children: /* @__PURE__ */ l("path", {
			d: "M18.244 2.25H21.552L14.325 10.51L22.827 21.75H16.17L10.956 14.933L4.99 21.75H1.68L9.41 12.915L1.254 2.25H8.08L12.793 8.481L18.244 2.25ZM17.083 19.77H18.916L7.084 4.126H5.117L17.083 19.77Z",
			fill: "currentColor"
		})
	}) : /* @__PURE__ */ l("svg", {
		width: "20",
		height: "20",
		viewBox: "0 0 100 100",
		fill: "none",
		xmlns: "http://www.w3.org/2000/svg",
		"aria-hidden": "true",
		children: /* @__PURE__ */ l("path", {
			d: "M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z",
			fill: "currentColor"
		})
	});
}
function Xe({ item: e, onNavigate: t }) {
	let [n, r] = h(!1), i = e.icon !== void 0 && !n;
	return /* @__PURE__ */ u("a", {
		href: e.href,
		...J,
		className: `more-menu__link${e.description ? "" : " more-menu__link--solo"}`,
		onClick: t,
		children: [/* @__PURE__ */ l("span", {
			className: `more-menu__icon${i ? " more-menu__icon--image" : ""}`,
			"aria-hidden": "true",
			children: i ? /* @__PURE__ */ l("img", {
				src: e.icon,
				alt: "",
				className: "more-menu__icon-img",
				onError: () => r(!0)
			}) : /* @__PURE__ */ l("span", {
				className: "more-menu__icon-letter",
				children: (e.label.replace(/^\./, "").trim()[0] || "?").toUpperCase()
			})
		}), /* @__PURE__ */ u("span", {
			className: "more-menu__link-text",
			children: [/* @__PURE__ */ l("span", {
				className: "more-menu__link-title",
				children: e.label
			}), e.description && /* @__PURE__ */ l("span", {
				className: "more-menu__link-desc",
				children: e.description
			})]
		})]
	});
}
function Ze({ menu: e, open: t, mobile: n, onEnter: r, onLeave: i, onNavigate: a }) {
	let { explore: o } = e, [s, d] = h(o.sections[0]?.id), f = o.sections.find((e) => e.id === s)?.items ?? [];
	return /* @__PURE__ */ u("div", {
		className: `cp0x-site-menu more-menu${t ? " is-open" : ""}${n ? " more-menu--mobile" : ""}`,
		onMouseEnter: r,
		onMouseLeave: i,
		children: [!n && /* @__PURE__ */ l("div", {
			className: "more-menu__bridge",
			"aria-hidden": "true"
		}), /* @__PURE__ */ u("div", {
			className: "more-menu__inner",
			children: [
				!n && /* @__PURE__ */ u("div", {
					className: "more-menu__header",
					children: [/* @__PURE__ */ l("h2", {
						className: "more-menu__title",
						children: o.title
					}), /* @__PURE__ */ l("p", {
						className: "more-menu__subtitle",
						children: o.subtitle
					})]
				}),
				n ? /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("div", {
					className: "more-menu__tabs",
					role: "tablist",
					"aria-label": o.title,
					children: o.sections.map((e) => /* @__PURE__ */ l("button", {
						type: "button",
						role: "tab",
						className: `more-menu__tab${s === e.id ? " is-active" : ""}`,
						"aria-selected": s === e.id,
						id: `more-tab-${e.id}`,
						"aria-controls": `more-panel-${e.id}`,
						onClick: () => d(e.id),
						children: e.title
					}, e.id))
				}), /* @__PURE__ */ l("div", {
					className: "more-menu__tab-panel",
					role: "tabpanel",
					id: `more-panel-${s}`,
					"aria-labelledby": `more-tab-${s}`,
					children: f.map((e) => /* @__PURE__ */ l(Xe, {
						item: e,
						onNavigate: a
					}, e.id))
				})] }) : /* @__PURE__ */ l("div", {
					className: "more-menu__columns",
					children: o.sections.map((e) => /* @__PURE__ */ u("div", {
						className: "more-menu__column",
						children: [/* @__PURE__ */ l("h3", {
							className: "more-menu__column-title",
							children: e.title
						}), e.items.map((e) => /* @__PURE__ */ l(Xe, {
							item: e,
							onNavigate: a
						}, e.id))]
					}, e.id))
				}),
				/* @__PURE__ */ u("div", {
					className: "more-menu__footer",
					children: [!n && /* @__PURE__ */ l("span", {
						className: "more-menu__community",
						children: o.community
					}), o.social.map((e) => /* @__PURE__ */ l("a", {
						href: e.href,
						...J,
						className: "more-menu__social",
						title: e.label,
						"aria-label": e.label,
						children: /* @__PURE__ */ l(Ye, { id: e.id })
					}, e.id))]
				})
			]
		})]
	});
}
function Qe({ locale: t, origin: n, iconBase: r, mobileBelow: i = 960, newTab: a = !0, current: o }) {
	let s = e(t, {
		origin: n,
		iconBase: r
	}), f = qe(i), [p, g] = h(!1), [v, y] = h(!1), [b, x] = h(0), S = m(void 0), C = m(null), w = m(null), T = () => Array.from(w.current?.querySelectorAll("a[href], button:not([disabled])") ?? []), E = () => {
		clearTimeout(S.current), g(!0);
	}, D = () => {
		clearTimeout(S.current), S.current = setTimeout(() => g(!1), Ke);
	}, ee = () => {
		clearTimeout(S.current), g((e) => !e);
	}, O = () => {
		clearTimeout(S.current), g(!1), y(!1);
	}, k = () => {
		let e = C.current?.closest("header") ?? C.current?.parentElement;
		x(Math.max(0, e?.getBoundingClientRect().bottom ?? 0)), y((e) => !e);
	};
	d(() => {
		let e = (e) => {
			e.key === "Escape" && (clearTimeout(S.current), g(!1), v && (y(!1), C.current?.focus()));
		};
		return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
	}, [v]), d(() => () => clearTimeout(S.current), []), d(() => {
		f ? y(!1) : g(!1);
	}, [f]), d(() => {
		if (!v) return;
		let e = document.documentElement, t = e.style.overflow;
		return e.style.overflow = "hidden", () => {
			e.style.overflow = t;
		};
	}, [v]);
	let A = (e) => ({
		href: e.href,
		...e.external || a ? J : {},
		"aria-current": e.id === o ? "page" : void 0
	});
	return f ? /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ u("nav", {
		className: "cp0x-site-menu desktop-menu",
		children: [s.links.map((e) => /* @__PURE__ */ l("a", {
			className: `navigation-link nav-link${e.id === o ? " active" : ""}`,
			...A(e),
			children: /* @__PURE__ */ l("span", {
				className: "nav-item-inner",
				children: e.label
			})
		}, e.id)), /* @__PURE__ */ l("div", {
			className: "nav-dropdown-wrapper nav-more-trigger",
			onMouseEnter: E,
			onMouseLeave: D,
			children: /* @__PURE__ */ l("button", {
				type: "button",
				className: `navigation-link nav-link nav-link-dropdown${p ? " active" : ""}`,
				"aria-expanded": p,
				"aria-haspopup": "menu",
				onClick: ee,
				children: /* @__PURE__ */ u("span", {
					className: "nav-item-inner nav-dropdown-trigger",
					children: [s.more, /* @__PURE__ */ l(Je, { open: p })]
				})
			})
		})]
	}), /* @__PURE__ */ l(Ze, {
		menu: s,
		open: p,
		onEnter: E,
		onLeave: D,
		onNavigate: O
	})] }) : /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l("div", {
		className: "cp0x-site-menu mobile-menu",
		children: /* @__PURE__ */ u("div", {
			ref: C,
			className: `burger-menu${v ? " is-active" : ""}`,
			role: "button",
			tabIndex: 0,
			"aria-label": s.more,
			"aria-expanded": v,
			onClick: k,
			onKeyDown: (e) => {
				if (e.key === "Tab" && !e.shiftKey && v) {
					let t = T()[0];
					if (!t) return;
					e.preventDefault(), t.focus();
				} else (e.key === "Enter" || e.key === " ") && (e.preventDefault(), k());
			},
			children: [
				/* @__PURE__ */ l("span", {}),
				/* @__PURE__ */ l("span", {}),
				/* @__PURE__ */ l("span", {})
			]
		})
	}), v && _(/* @__PURE__ */ l("div", {
		ref: w,
		className: "cp0x-site-menu mobile-nav is-active",
		style: { top: b },
		onKeyDown: (e) => {
			if (e.key !== "Tab") return;
			let t = T(), n = e.shiftKey ? t[0] : t[t.length - 1];
			document.activeElement === n && (e.preventDefault(), C.current?.focus());
		},
		children: /* @__PURE__ */ l("div", {
			className: "mobile-nav__content",
			children: /* @__PURE__ */ u("div", {
				className: "mobile-nav__items",
				children: [s.links.map((e) => /* @__PURE__ */ l("a", {
					className: `navigation-link mobile-nav__item${e.id === o ? " active" : ""}`,
					...A(e),
					onClick: O,
					children: /* @__PURE__ */ l("span", {
						className: "nav-item-inner",
						children: e.label
					})
				}, e.id)), /* @__PURE__ */ l(Ze, {
					menu: s,
					open: !0,
					mobile: !0,
					onNavigate: O
				})]
			})
		})
	}), document.body)] });
}
// src/shell/Cp0xLogo.tsx
function $e() {
	return /* @__PURE__ */ u("svg", {
		width: 1386 / 26,
		height: "22",
		viewBox: "0 0 63 26",
		fill: "none",
		role: "img",
		"aria-label": "cp0x",
		children: [
			/* @__PURE__ */ l("path", {
				d: "M6.61563 18.4589C7.05716 18.4589 7.48545 18.3882 7.90048 18.2469C8.32435 18.1057 8.69965 17.9114 9.02639 17.6641C9.35312 17.408 9.61362 17.1122 9.8079 16.7766C10.011 16.4323 10.117 16.0614 10.1258 15.664H12.4438C12.435 16.2998 12.2672 16.9091 11.9405 17.4919C11.6226 18.0659 11.1943 18.5737 10.6556 19.0152C10.117 19.4479 9.49883 19.7967 8.80121 20.0616C8.10359 20.3177 7.37506 20.4458 6.61563 20.4458C5.52946 20.4458 4.58017 20.2515 3.76775 19.863C2.95534 19.4744 2.27538 18.9534 1.72788 18.2999C1.18921 17.6376 0.783006 16.8782 0.509257 16.0216C0.235507 15.1562 0.0986328 14.2467 0.0986328 13.293V12.7366C0.0986328 11.7918 0.235507 10.8866 0.509257 10.0212C0.783006 9.15582 1.18921 8.39639 1.72788 7.74293C2.27538 7.08063 2.95534 6.55521 3.76775 6.16666C4.58017 5.77811 5.52946 5.58384 6.61563 5.58384C7.46337 5.58384 8.24046 5.72071 8.94691 5.99446C9.66219 6.25938 10.2759 6.62585 10.7881 7.09388C11.3091 7.55307 11.7153 8.10057 12.0067 8.73637C12.2981 9.37217 12.4438 10.0521 12.4438 10.7762H10.1258C10.117 10.3435 10.0198 9.93733 9.83439 9.55762C9.65778 9.16907 9.41494 8.82909 9.10586 8.53768C8.79679 8.24627 8.42591 8.01667 7.99321 7.84889C7.56934 7.68111 7.11014 7.59722 6.61563 7.59722C5.8562 7.59722 5.21598 7.75176 4.69497 8.06083C4.18279 8.36107 3.76775 8.75845 3.44985 9.25296C3.13195 9.73865 2.90235 10.2861 2.76106 10.8955C2.6286 11.5048 2.56238 12.1185 2.56238 12.7366V13.293C2.56238 13.9199 2.6286 14.5425 2.76106 15.1606C2.90235 15.77 3.12753 16.3219 3.43661 16.8164C3.75451 17.3021 4.16955 17.6994 4.68172 18.0085C5.20273 18.3088 5.84737 18.4589 6.61563 18.4589Z",
				fill: "#EEEEEE"
			}),
			/* @__PURE__ */ l("path", {
				d: "M28.624 13.1738C28.624 14.1981 28.5004 15.1562 28.2531 16.0481C28.0059 16.9312 27.6438 17.6994 27.167 18.3529C26.6901 19.0064 26.0984 19.5186 25.392 19.8894C24.6944 20.2603 23.8952 20.4458 22.9945 20.4458C22.1203 20.4458 21.3476 20.3045 20.6764 20.0219C20.0141 19.7393 19.4446 19.3331 18.9677 18.8033V25.6912H16.5172V5.84876H18.7558L18.875 7.41178C19.3519 6.82013 19.9258 6.36976 20.597 6.06069C21.2769 5.74279 22.0629 5.58384 22.9547 5.58384C23.8731 5.58384 24.6855 5.76487 25.392 6.12692C26.0984 6.48898 26.6901 6.99232 27.167 7.63696C27.6438 8.28159 28.0059 9.05427 28.2531 9.955C28.5004 10.8469 28.624 11.8271 28.624 12.8956V13.1738ZM26.1735 12.8956C26.1735 12.198 26.094 11.5357 25.9351 10.9087C25.785 10.2729 25.5465 9.71657 25.2198 9.23972C24.9019 8.75403 24.4957 8.3699 24.0012 8.08732C23.5067 7.80474 22.915 7.66345 22.2262 7.66345C21.4403 7.66345 20.778 7.84889 20.2393 8.21978C19.7095 8.58183 19.2856 9.04986 18.9677 9.62385V16.525C19.2856 17.0901 19.7095 17.5537 20.2393 17.9158C20.7692 18.269 21.4403 18.4456 22.2527 18.4456C22.9327 18.4456 23.5199 18.3043 24.0144 18.0218C24.5089 17.7304 24.9151 17.3418 25.233 16.8561C25.5509 16.3704 25.785 15.8097 25.9351 15.1739C26.094 14.5381 26.1735 13.8714 26.1735 13.1738V12.8956Z",
				fill: "#EEEEEE"
			}),
			/* @__PURE__ */ l("path", {
				d: "M45.0954 12.8029C45.0954 14.0303 44.9541 15.1209 44.6715 16.0746C44.389 17.0195 43.9827 17.8187 43.4529 18.4721C42.9231 19.1168 42.274 19.6069 41.5058 19.9424C40.7375 20.278 39.8588 20.4458 38.8698 20.4458C37.8896 20.4458 37.011 20.278 36.2339 19.9424C35.4656 19.6069 34.8121 19.1168 34.2735 18.4721C33.7348 17.8187 33.3198 17.0195 33.0284 16.0746C32.7458 15.1209 32.6045 14.0303 32.6045 12.8029V8.286C32.6045 7.05855 32.7458 5.97238 33.0284 5.0275C33.3109 4.0738 33.7172 3.27021 34.247 2.61674C34.7857 1.96328 35.4391 1.46876 36.2074 1.1332C36.9845 0.788807 37.8631 0.61661 38.8433 0.61661C39.8324 0.61661 40.711 0.788807 41.4793 1.1332C42.2564 1.46876 42.9098 1.96328 43.4397 2.61674C43.9783 3.27021 44.389 4.0738 44.6715 5.0275C44.9541 5.97238 45.0954 7.05855 45.0954 8.286V12.8029ZM35.0682 12.3128L42.5787 6.55079C42.4374 5.27035 42.0621 4.29898 41.4528 3.63668C40.8523 2.96555 39.9825 2.62999 38.8433 2.62999C37.5541 2.62999 36.6003 3.06711 35.9822 3.94134C35.3729 4.80674 35.0682 6.07393 35.0682 7.74292V12.3128ZM42.6317 8.89532L35.1345 14.6308C35.2846 15.8759 35.6687 16.8252 36.2869 17.4787C36.905 18.1321 37.766 18.4589 38.8698 18.4589C40.1679 18.4589 41.1172 18.0173 41.7177 17.1343C42.327 16.2512 42.6317 14.9796 42.6317 13.3195V8.89532Z",
				fill: "#2CFFFE"
			}),
			/* @__PURE__ */ l("path", {
				d: "M55.3986 11.1604L59.2266 5.84875H62.101L56.7629 12.9353L62.2467 20.1808H59.4121L55.4515 14.7235L51.491 20.1808H48.6299L54.1137 12.9353L48.7756 5.84875H51.6102L55.3986 11.1604Z",
				fill: "#EEEEEE"
			})
		]
	});
}
var Y = {
	shell: "_shell_1di6q_1",
	header: "_header_1di6q_10",
	brand: "_brand_1di6q_48",
	wordmark: "_wordmark_1di6q_55",
	product: "_product_1di6q_59",
	desktopNav: "_desktopNav_1di6q_69",
	navLink: "_navLink_1di6q_75",
	group: "_group_1di6q_91",
	groupTrigger: "_groupTrigger_1di6q_95",
	chevron: "_chevron_1di6q_112",
	footer: "_footer_1di6q_129",
	address: "_address_1di6q_130",
	actions: "_actions_1di6q_135",
	mobileNav: "_mobileNav_1di6q_143",
	menu: "_menu_1di6q_147",
	groupMenu: "_groupMenu_1di6q_182",
	richLink: "_richLink_1di6q_200",
	itemIcon: "_itemIcon_1di6q_208",
	itemIconImage: "_itemIconImage_1di6q_225",
	itemText: "_itemText_1di6q_237",
	itemTitle: "_itemTitle_1di6q_244",
	itemDescription: "_itemDescription_1di6q_251",
	groupItems: "_groupItems_1di6q_269",
	main: "_main_1di6q_273",
	footerRow: "_footerRow_1di6q_286",
	footerItem: "_footerItem_1di6q_295",
	separator: "_separator_1di6q_306",
	socials: "_socials_1di6q_311",
	copied: "_copied_1di6q_340",
	donation: "_donation_1di6q_347",
	copyFailed: "_copyFailed_1di6q_357"
};
// src/shell/AppShell.tsx
function et(e) {
	return "items" in e;
}
var X = {
	target: "_blank",
	rel: "noopener noreferrer"
}, tt = {
	menu: "Menu",
	closeMenu: "Close menu",
	nav: "Primary",
	copied: "Copied",
	copyFailed: "Copy failed: select the address and copy it",
	copyAddress: (e) => `Copy ${e} address`
};
function nt({ icon: e, label: t }) {
	let [n, r] = h(!1), i = e !== void 0 && !n;
	return /* @__PURE__ */ l("span", {
		className: b(Y.itemIcon, i && Y.itemIconImage),
		"aria-hidden": "true",
		children: i ? /* @__PURE__ */ l("img", {
			src: e,
			alt: "",
			loading: "lazy",
			decoding: "async",
			onError: () => r(!0)
		}) : (t.replace(/^\./, "").trim()[0] ?? "?").toUpperCase()
	});
}
function Z({ nav: e, labels: t, onSelect: n }) {
	return e.map(({ label: e, href: r, active: i, newTab: a, icon: o, description: s }) => {
		let d = o !== void 0 || s !== void 0;
		return /* @__PURE__ */ l("a", {
			className: b(Y.navLink, d && Y.richLink),
			href: r,
			...a ? X : {},
			"aria-label": a && t.newTab ? t.newTab(e) : void 0,
			"aria-current": i ? "page" : void 0,
			onClick: n,
			children: d ? /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ l(nt, {
				icon: o,
				label: e
			}), /* @__PURE__ */ u("span", {
				className: Y.itemText,
				children: [/* @__PURE__ */ l("span", {
					className: Y.itemTitle,
					children: e
				}), s && /* @__PURE__ */ l("span", {
					className: Y.itemDescription,
					children: s
				})]
			})] }) : e
		}, `${r}:${e}`);
	});
}
function Q(e, t, n, r) {
	d(() => {
		if (!e) return;
		let i = (e) => e instanceof Node && (r.current?.contains(e) || n.current?.contains(e));
		function a(e) {
			e.key !== "Escape" || e.defaultPrevented || (e.preventDefault(), t(), n.current?.focus());
		}
		function o(e) {
			e.target && !i(e.target) && t();
		}
		function s(e) {
			e.target && !i(e.target) && t();
		}
		return window.addEventListener("keydown", a), document.addEventListener("focusin", s), document.addEventListener("pointerdown", o), () => {
			window.removeEventListener("keydown", a), document.removeEventListener("focusin", s), document.removeEventListener("pointerdown", o);
		};
	}, [e]);
}
var rt = 150;
function it({ group: e, labels: t }) {
	let [n, r] = h(!1), i = f(), a = m(null), o = m(null), s = m(null), c = m(null);
	Q(n, () => r(!1), a, o);
	function p() {
		s.current !== null && clearTimeout(s.current), s.current = null;
	}
	return d(() => p, []), /* @__PURE__ */ u("div", {
		className: Y.group,
		onPointerEnter: (e) => {
			e.pointerType === "mouse" && (p(), r(!0));
		},
		onPointerLeave: (e) => {
			e.pointerType === "mouse" && (p(), s.current = setTimeout(() => r(!1), rt));
		},
		children: [/* @__PURE__ */ u("button", {
			ref: a,
			type: "button",
			className: b(Y.navLink, Y.groupTrigger),
			"aria-expanded": n,
			"aria-controls": i,
			onPointerDown: (e) => {
				c.current = e.pointerType;
			},
			onClick: () => {
				let e = c.current === "mouse";
				c.current = null, p(), r((t) => e || !t);
			},
			children: [e.label, /* @__PURE__ */ l(D, {
				name: "chevronDown",
				size: 14,
				className: Y.chevron
			})]
		}), /* @__PURE__ */ l("div", {
			ref: o,
			id: i,
			className: b(Y.menu, Y.groupMenu),
			hidden: !n,
			children: /* @__PURE__ */ l(Z, {
				nav: e.items,
				labels: t,
				onSelect: () => r(!1)
			})
		})]
	});
}
function at({ group: e, labels: t, open: n, onToggle: r, onSelect: i }) {
	let a = f();
	return /* @__PURE__ */ u(c, { children: [/* @__PURE__ */ u("button", {
		type: "button",
		className: b(Y.navLink, Y.groupTrigger),
		"aria-expanded": n,
		"aria-controls": a,
		onClick: r,
		children: [e.label, /* @__PURE__ */ l(D, {
			name: "chevronDown",
			size: 14,
			className: Y.chevron
		})]
	}), /* @__PURE__ */ l("div", {
		id: a,
		className: Y.groupItems,
		hidden: !n,
		children: /* @__PURE__ */ l(Z, {
			nav: e.items,
			labels: t,
			onSelect: i
		})
	})] });
}
function ot({ nav: e, labels: t }) {
	let [n, r] = h(!1), [i, a] = h(null), o = f(), s = m(null), c = m(null);
	return Q(n, () => r(!1), s, c), /* @__PURE__ */ u("div", {
		className: Y.mobileNav,
		children: [/* @__PURE__ */ l(j, {
			icon: "menu",
			size: 40,
			"aria-label": n ? t.closeMenu : t.menu,
			"aria-expanded": n,
			"aria-controls": o,
			onClick: (e) => {
				s.current = e.currentTarget, r((e) => !e);
			}
		}), /* @__PURE__ */ l("nav", {
			ref: c,
			id: o,
			className: Y.menu,
			"aria-label": t.nav,
			hidden: !n,
			children: e.map((e) => et(e) ? /* @__PURE__ */ l(at, {
				group: e,
				labels: t,
				open: i === e.label,
				onToggle: () => a((t) => t === e.label ? null : e.label),
				onSelect: () => r(!1)
			}, `group:${e.label}`) : /* @__PURE__ */ l(Z, {
				nav: [e],
				labels: t,
				onSelect: () => r(!1)
			}, `${e.href}:${e.label}`))
		})]
	});
}
var st = 1500, $ = 4e3;
function ct({ label: e, address: t, labels: n }) {
	let [r, i] = h(null), a = m(null);
	d(() => {
		if (r === null) return;
		let e = setTimeout(() => i(null), r.until - Date.now());
		return () => clearTimeout(e);
	}, [r]);
	function o() {
		let e = a.current, t = window.getSelection();
		if (!e || !t) return;
		let n = document.createRange();
		n.selectNodeContents(e), t.removeAllRanges(), t.addRange(n);
	}
	async function s() {
		if (!navigator.clipboard?.writeText) i({
			status: "failed",
			until: Date.now() + $
		}), o();
		else {
			try {
				await navigator.clipboard.writeText(t);
			} catch {
				i({
					status: "failed",
					until: Date.now() + $
				}), o();
				return;
			}
			i({
				status: "copied",
				until: Date.now() + st
			});
		}
	}
	let c = r === null ? "" : r.status === "copied" ? n.copied : n.copyFailed;
	return /* @__PURE__ */ u("span", {
		className: Y.donation,
		children: [
			e,
			" ",
			/* @__PURE__ */ l("button", {
				ref: a,
				type: "button",
				className: Y.address,
				title: n.copyAddress(e),
				onClick: s,
				children: t
			}),
			/* @__PURE__ */ l("span", {
				className: b(Y.copied, r?.status === "failed" && Y.copyFailed),
				role: "status",
				children: c
			})
		]
	});
}
function lt({ footerLinks: e = [], donate: t = [], socials: n = [], labels: r }) {
	let i = /* @__PURE__ */ l("span", {
		className: Y.separator,
		"aria-hidden": "true",
		children: " · "
	});
	return /* @__PURE__ */ l("footer", {
		className: Y.footer,
		children: /* @__PURE__ */ u("div", {
			className: Y.footerRow,
			children: [
				e.map(({ label: a, href: o, newTab: s }, c) => /* @__PURE__ */ u("span", {
					className: Y.footerItem,
					children: [/* @__PURE__ */ l("a", {
						href: o,
						...s ? X : {},
						"aria-label": s && r.newTab ? r.newTab(a) : void 0,
						children: a
					}), (c < e.length - 1 || t.length > 0 || n.length > 0) && i]
				}, `link:${o}:${a}`)),
				t.map(({ label: e, address: a }, o) => /* @__PURE__ */ u("span", {
					className: Y.footerItem,
					children: [/* @__PURE__ */ l(ct, {
						label: e,
						address: a,
						labels: r
					}), (o < t.length - 1 || n.length > 0) && i]
				}, `donate:${e}:${a}`)),
				n.length > 0 && /* @__PURE__ */ l("span", {
					className: Y.socials,
					children: n.map(({ label: e, href: t, icon: n }) => /* @__PURE__ */ l("a", {
						href: t,
						"aria-label": r.newTab ? r.newTab(e) : e,
						...X,
						children: n
					}, `${t}:${e}`))
				})
			]
		})
	});
}
function ut({ product: e, homeHref: t = "/", nav: n = [], siteMenu: r, actions: i, footerLinks: a, donate: o, socials: s, labels: c = tt, children: f }) {
	let p = V() !== "desktop", h = m(null), g = m(null);
	return d(() => {
		let e = h.current, t = g.current;
		if (!e || !t || typeof ResizeObserver > "u") return;
		let n = () => e.style.setProperty("--pi-shell-header-h", t.offsetHeight + "px"), r = new ResizeObserver(n);
		return r.observe(t), n(), () => r.disconnect();
	}, []), /* @__PURE__ */ u("div", {
		ref: h,
		className: Y.shell,
		children: [
			/* @__PURE__ */ u("header", {
				ref: g,
				className: Y.header,
				children: [
					/* @__PURE__ */ u("div", {
						className: Y.brand,
						children: [/* @__PURE__ */ l("a", {
							className: Y.wordmark,
							href: t,
							children: /* @__PURE__ */ l($e, {})
						}), /* @__PURE__ */ l("span", {
							className: Y.product,
							children: e
						})]
					}),
					r && /* @__PURE__ */ l(Qe, { ...r }),
					!r && !p && /* @__PURE__ */ l("nav", {
						className: Y.desktopNav,
						"aria-label": c.nav,
						children: n.map((e) => et(e) ? /* @__PURE__ */ l(it, {
							group: e,
							labels: c
						}, `group:${e.label}`) : /* @__PURE__ */ l(Z, {
							nav: [e],
							labels: c
						}, `${e.href}:${e.label}`))
					}),
					/* @__PURE__ */ u("div", {
						className: Y.actions,
						children: [i, !r && p && /* @__PURE__ */ l(ot, {
							nav: n,
							labels: c
						})]
					})
				]
			}),
			/* @__PURE__ */ l("main", {
				className: Y.main,
				children: f
			}),
			/* @__PURE__ */ l(lt, {
				footerLinks: a,
				donate: o,
				socials: s,
				labels: c
			})
		]
	});
}
// src/shell/cp0xNav.ts
var dt = "https://cp0x.com/uploads/icons/", ft = [
	{
		label: "Permissionless",
		items: [
			{
				label: "Aave",
				icon: "aave.svg",
				href: "https://aave.cp0x.com"
			},
			{
				label: "Morpho",
				icon: "morpho.svg",
				href: "https://morpho.cp0x.com"
			},
			{
				label: "Euler",
				icon: "euler.svg",
				href: "https://euler.cp0x.com"
			},
			{
				label: "Uniswap",
				icon: "uniswap.svg",
				href: "https://uniswap.cp0x.com"
			},
			{
				label: "Spark",
				icon: "spark.svg",
				href: "https://spark.cp0x.com"
			},
			{
				label: {
					en: "All interfaces",
					ru: "Все интерфейсы",
					zh: "全部接口"
				},
				description: {
					en: "10+ more protocols",
					ru: "ещё 10+ протоколов",
					zh: "还有 10+ 个协议"
				},
				icon: "pi.svg",
				href: "https://pi.cp0x.com"
			}
		]
	},
	{
		label: {
			en: "Tools",
			ru: "Инструменты",
			zh: "工具"
		},
		items: [
			{
				label: "Wrap",
				description: {
					en: "Wrap and unwrap native tokens into their wrapped versions",
					ru: "Преобразование собственных токенов блокчейна в их обернутые версии",
					zh: "将原生区块链代币转换为包装代币"
				},
				icon: "wrap.png",
				href: "https://wrap.cp0x.com"
			},
			{
				label: "Akash Console",
				description: {
					en: "Deploy and manage decentralized cloud infrastructure on Akash Network",
					ru: "Развертывайте и управляйте децентрализованной инфраструктурой облака на сети Akash",
					zh: "在 Akash 网络上部署和管理去中心化的云计算基础设施"
				},
				icon: "akash.svg",
				href: "https://akash.cp0x.com"
			},
			{
				label: "HL Recovery",
				description: {
					en: "Get your assets out of Hyperliquid.",
					ru: "Получите свои активы из Hyperliquid.",
					zh: "从 Hyperliquid 获取您的资产。"
				},
				icon: "hlrecovery.gif",
				href: "https://hlrecovery.cp0x.com"
			},
			{
				label: ".gwei",
				description: {
					en: ".gwei is an ownerless namespace on Ethereum",
					ru: ".gwei - это бесхозный пространства на Ethereum",
					zh: ".gwei - 以太坊上的无主命名空间"
				},
				icon: "gwei.svg",
				href: "https://gwei.cp0x.com"
			},
			{
				label: "Swap",
				description: {
					en: "Swap tokens across chains with the best available routes",
					ru: "Обмен токенов между сетями по лучшим доступным маршрутам",
					zh: "跨链兑换代币，选择最佳可用路径"
				},
				icon: "swap.svg",
				href: "https://swap.cp0x.com"
			}
		]
	},
	{
		label: "Dashboards",
		items: [
			{
				label: "Perp DEX Vaults",
				description: {
					en: "Curated DeFi vaults and yields",
					ru: "Курируемые DeFi-волты и доходности",
					zh: "精选 DeFi 金库与收益"
				},
				icon: "vaults.svg",
				href: "https://cp0x.com/perp-dex-vaults"
			},
			{
				label: "x402",
				description: "Facilitators verify and settle x402 payments and index paid services.",
				icon: "x402.svg",
				href: "https://x402.cp0x.com"
			},
			{
				label: "RWA Explorer",
				description: {
					en: "Explore tokenized stocks and compare their DeFi opportunities",
					ru: "Исследуйте токенизированные акции и сравните их DeFi возможности",
					zh: "探索代币化股票并比较它们的 DeFi 机会"
				},
				icon: "rwa.svg",
				href: "https://rwa.cp0x.com"
			},
			{
				label: "Restricted",
				description: {
					en: "Track and analyze how DeFi and Web3 interfaces restrict user access",
					ru: "Отслеживайте и анализируйте, как DeFi и Web3 интерфейсы ограничивают доступ пользователей",
					zh: "跟踪和分析 DeFi 和 Web3 接口如何限制用户访问"
				},
				icon: "restricted.svg",
				href: "https://restricted.cp0x.com"
			},
			{
				label: "DAO",
				description: {
					en: "cp0x governance activity across 20+ DAOs",
					ru: "Активность cp0x в управлении 20+ DAO",
					zh: "cp0x 在 20+ 个 DAO 中的治理活动"
				},
				icon: "dao.svg",
				href: "https://dao.cp0x.com"
			},
			{
				label: "DeFi DNA",
				description: {
					en: "DeFi risk feeds side by side, verbatim",
					ru: "DeFi risk-фиды бок о бок, как опубликовано",
					zh: "并排对照 DeFi 风险数据源原文"
				},
				icon: "defi-dna.svg",
				href: "https://defidna.io"
			}
		]
	},
	{
		label: "Explore cp0x",
		items: [
			{
				label: "cp0x",
				description: {
					en: "Liquidity hub: deals, community, education",
					ru: "Хаб ликвидности: сделки, комьюнити, обучение",
					zh: "流动性中心：交易、社区与教育"
				},
				icon: "about.svg",
				href: "https://cp0x.com"
			},
			{
				label: "Learn",
				description: {
					en: "Articles, knowledge maps and emulators",
					ru: "Статьи, карта знаний и эмуляторы",
					zh: "文章、知识地图与交互模拟器"
				},
				icon: "learn.svg",
				href: "https://learn.cp0x.com"
			},
			{
				label: {
					en: "Loyalty",
					ru: "Loyalty",
					zh: "忠诚度"
				},
				description: {
					en: "Loyalty program and ranks",
					ru: "Программа лояльности и звания",
					zh: "忠诚度计划与等级"
				},
				icon: "loyalty.svg",
				href: "https://cp0x.com/loyalty"
			},
			{
				label: {
					en: "Docs",
					ru: "Документация",
					zh: "文档"
				},
				description: {
					en: "Guides, reports and documentation",
					ru: "Гайды, отчёты и документация",
					zh: "指南、报告与文档"
				},
				icon: "docs.svg",
				href: "https://cp0x.com/docs"
			},
			{
				label: {
					en: "Blog",
					ru: "Блог",
					zh: "博客"
				},
				description: {
					en: "News, research and updates",
					ru: "Новости, исследования и апдейты",
					zh: "新闻、研究与动态"
				},
				icon: "blog.svg",
				href: "https://cp0x.com/blog"
			},
			{
				label: {
					en: "About",
					ru: "О нас",
					zh: "关于我们"
				},
				description: {
					en: "Who we are and what we build",
					ru: "Кто мы и что делаем",
					zh: "我们是谁以及我们在做什么"
				},
				icon: "about.svg",
				href: "https://cp0x.com/about"
			},
			{
				label: {
					en: "Media Kit",
					ru: "Media Kit",
					zh: "媒体工具包"
				},
				description: {
					en: "Logos and brand assets",
					ru: "Логотипы и бренд-материалы",
					zh: "标志与品牌素材"
				},
				icon: "media-kit.svg",
				href: "https://cp0x.com/about#media-kit"
			},
			{
				label: {
					en: "Our bot",
					ru: "Наш бот",
					zh: "我们的机器人"
				},
				description: {
					en: "Deals, OTC and vault tracking",
					ru: "Сделки, OTC и трекинг волтов",
					zh: "交易、OTC 与金库追踪"
				},
				icon: "telegram.svg",
				href: "https://t.me/cp0x_v2_bot"
			}
		]
	}
];
function pt(e) {
	let t = e?.toLowerCase().split(/[-_]/)[0];
	return t === "ru" || t === "zh" ? t : "en";
}
function mt(e) {
	let t = pt(e), n = (e) => typeof e == "string" ? e : e[t];
	return ft.map(({ label: e, items: t }) => ({
		label: n(e),
		items: t.map(({ label: e, description: t, icon: r, href: i }) => ({
			label: n(e),
			href: i,
			newTab: !0,
			icon: dt + r,
			...t === void 0 ? {} : { description: n(t) }
		}))
	}));
}
export { ce as AmountInput, ue as AmountText, ut as AppShell, ye as Badge, te as Button, re as Card, Ie as Chip, Re as CopyButton, ae as Divider, Ne as Facts, se as Field, ie as Glass, E as ICON_NAMES, D as Icon, j as IconButton, ne as LinkButton, pe as ReviewSkeleton, De as Sheet, je as SheetHeader, Qe as SiteMenu, I as Skeleton, O as Spinner, fe as Switch, _e as Tag, C as Text, Me as Tiles, Ge as Toaster, B as Tooltip, Pe as TxReviewCard, P as amountFontSize, s as colors, mt as cp0xNav, Ce as currentBreakpoint, He as dismissToast, r as fontWeights, a as radius, n as shadow, t as sheetBackground, Ve as showToast, e as siteMenu, i as space, o as type, V as useBreakpoint };
