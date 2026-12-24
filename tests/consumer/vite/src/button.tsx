import { createRoot } from "react-dom/client";

import { Button } from "@qntx/ui/button";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("missing #root");
}
createRoot(root).render(<Button label="Isolated Button" />);
