# Can you read the minute beside the calendar?

## Read the minute before revealing the fixture

At 1×, read each unlabelled frame in full, then inspect the time and calendar at original size. Write `?` for any incomplete digit, even if its shape suggests a likely value. Reverse the order and repeat before looking at the story. Require a complete match with the fixture. An accessible name alone cannot establish that a digit was visible.

I read A then B, then B then A. Both show one field with the date first and a calendar on the right. In both orders I read `11/15/2023` in each. Only A let me read the minute. These are the [two original frames from #74](https://github.com/qntx/ui/pull/74#issuecomment-8075607021) at 375 × 844, light, LTR, largest text and 1×. The PNGs are the 328 × 80 preview inside that viewport.

| Frame after reveal | Time read | First loss |
| --- | --- | --- |
| [A · 704522d](https://github.com/qntx/ui/blob/704522da451879c677a915534dd5913787a18a91/tests/visual/__screenshots__/gallery.spec.ts/gallery-forms-DateTimeField-Default-375-light-ltr-largest-static-0.png) | `11:13` | Minute readable up to the edge. No PM visible. |
| [B · 96312f7](https://github.com/qntx/ui/blob/96312f7e56d5db12b054d789aa3aba8c9f6a89c1/tests/visual/__screenshots__/gallery.spec.ts/gallery-forms-DateTimeField-Default-375-light-ltr-largest-static-0.png) | `11:1?` | The final `3` is missing before the icon. |

The [fixed clock](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/tests/visual/gallery.spec.ts#L12-L15) is 2023-11-14 23:13:20 UTC. In both revisions and the current gallery, [Default](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/packages/ui/src/primitives/date-time-field.specimen.tsx#L12-L22) adds one day. The [local input](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/packages/ui/src/primitives/date-time-field.web.tsx#L7-L25) therefore holds `2023-11-15T23:13`, or `11:13 PM` in en-US with the runner set to UTC. A passes the minute check but loses the period. B fails the minute check even though the underlying value is complete.
