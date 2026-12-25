import { toast } from "@qntx/ui";
import { getToasts } from "@qntx/ui/testing/toast";
import { createUniwindMock } from "@qntx/ui/testing/uniwind";

export function enumerateTestingApi(): string[] {
  const mock = createUniwindMock({ product: "#123456" });
  mock.useResolveClassNames("bg-product");
  return getToasts().map((entry) => {
    toast.dismiss(entry.id);
    return entry.message;
  });
}
