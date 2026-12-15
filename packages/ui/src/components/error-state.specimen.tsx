import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { ErrorState } from "./error-state";

export const specimens = defineSpecimens({
  group: "feedback",
  component: "ErrorState",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return <ErrorState message="The timeline could not be loaded." onRetry={noop} />;
    },
    WithDetails: () => {
      return (
        <ErrorState
          message="The timeline could not be loaded."
          onRetry={noop}
          onCopyDetails={noop}
        />
      );
    },
  },
});
