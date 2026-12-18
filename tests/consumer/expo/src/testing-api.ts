import { toast } from "@qntx/ui";
import { getToasts } from "@qntx/ui/testing/toast";
import { createUniwindMock } from "@qntx/ui/testing/uniwind";

export function enumerateTestingApi(): string[] {
  const mock = createUniwindMock({ brand: "#123456" });
  mock.useResolveClassNames("bg-brand");
  return getToasts().map((entry) => {
    toast.dismiss(entry.id);
    return entry.message;
  });
}
