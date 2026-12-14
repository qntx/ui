import { Button, formatCount, Text } from "@qntx/ui";

export default function Page() {
  const count = formatCount(123_456, "en");
  return (
    <main>
      <Button label="Next consumer button" variant="secondary" />
      <Text>Next server component text</Text>
      <p>Formatted count: {count}</p>
    </main>
  );
}
