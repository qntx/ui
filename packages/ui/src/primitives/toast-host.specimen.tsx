import { Button } from "../components/button";
import { defineSpecimens } from "../gallery/define-specimens";
import { toast } from "./toast";

export const specimens = defineSpecimens({
  group: "feedback",
  component: "ToastHost",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <Button
          label="Show toast"
          testID="toast-default"
          variant="primary"
          size="lg"
          onPress={() => {
            toast.show({ message: `Post published` });
          }}
        />
      );
    },
    Danger: () => {
      return (
        <Button
          label="Show danger toast"
          testID="toast-danger"
          variant="primary"
          size="lg"
          onPress={() => {
            toast.show({ message: `Something went wrong`, tone: "danger" });
          }}
        />
      );
    },
    WithAction: () => {
      return (
        <Button
          label="Show toast with action"
          testID="toast-action"
          variant="primary"
          size="lg"
          onPress={() => {
            toast.show({
              message: `Post deleted`,
              action: { label: `Undo`, onPress: () => undefined },
            });
          }}
        />
      );
    },
  },
});
