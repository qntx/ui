# @qntx/ui

Universal React components of the qntx design system: a DOM build for web bundlers and a React Native build for Metro, from one source.

Documentation and consumer guides live in [docs/](https://github.com/qntx/ui/tree/main/docs).

## Button

Import Button directly to keep the rest of the component catalogue out of the module graph.

```tsx
import { Button, type ButtonProps } from "@qntx/ui/button";

const props: ButtonProps = { label: "Save", variant: "primary" };
<Button {...props} />;
```

The root export and this entry share the same Button, ButtonProps, ButtonSize and ButtonVariant.
Browser and default resolution use the web build without native peers. Metro uses the React Native build.

## License

Licensed under the MIT License ([LICENSE](LICENSE) or <https://opensource.org/licenses/MIT>).

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project shall be licensed as above, without any additional terms or conditions.

---

<div align="center">

A **[QuantX](https://qntx.org)** open-source project.

<a href="https://qntx.org"><img alt="QuantX" width="369" src="https://raw.githubusercontent.com/qntx/.github/main/profile/qntx.svg" /></a>

Code is law. We write both.

</div>
