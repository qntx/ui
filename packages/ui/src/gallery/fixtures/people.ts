import type { AvatarStackPerson } from "../../components/avatar-stack";
import { ownedSource } from "../../media/source";

// A deterministic offline avatar: a 96x96 PNG silhouette so the "with src" demos never depend on
// the network. expo-image renders PNG data URIs.
export const AVATAR_SRC = ownedSource(
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAE/UlEQVR42u3a+TdWeRwH8PefMTNNZaRF2hejxWibFhkl02YkKclIGUmLJNuTfZd1IjUqJdIiBjFEESmkiCJKKM1ypvHb3HOeX5wzM9/Jfe73fu99zvec91/wOue5z/fz/nwwNu39uNSh8alDBinvDJPfTUh+a5Q0OPHU4KTEgcmJA8YJ/VPj+03i30yL65se2zcj9vWsmNezo1/Nie6dG9U7L7JnfmSPacRLs/DuBWHdC8O6FoV2LQ55YR7y3OLk8yWazqWazmXBHcuDOlYEPVsZ2L4qoH21f9sa/zbLE0/X+j2x8ntifbx1nW/ret/HNsdaNvi02Po0bzzavOlI0+YjTVsOP9p66KGd90N778ZtBxsdvB5s92pwPNCww7PeybN+1w/3nT3qdnvUueyv3bOv1tX9npv7vb1777q71exzq9n/fbWHa7Wn650De6q8XKoOulR676485PzLYeeKo7sqfHaWH3Mq93W6fXxHmZ9jmb9jacD20kCHkiCHkuBtP2vsi0Psi0O/KwqzKwq3uwWuQ9CJ2FoIrkPQidxSCK5D0InafBNch6ATIwBxHYJO7KYb4DoEnbiN18F1CDrxAhDXIegkfHsNXIegk2h7DVyHoJNkWwCuQ9BJ3lAArkPQSbG5Cq5D0Em1yQfXIeikrc8H1yHopK/LA9ch6Jy2zoMSdD4MD/9X2OpkWF8BQx2Cyz/DRCfzm1ww0RkVzcjIrHPGKhcy64imGRnZdLKsLkN1OtrIo3N27WWoUUcbGXTOWV6CSnW0oa2TbZkD9epoQ1Xn/JocqFpHG3o6F1ZfhNp1tKGkc1EAUuZ7Z7ShpJOz6gL0QEcbGjqXVp6HQiYJ3UNDJ1cAojeFygxEQ+fK19nQDx1tJNfJW5EN+RsMepFcJ3/5T6DUfjEBklznqgBEqRtkAiS5TsGyc6DUnDIBklzn+tKzoNQrMwGSXOeGAESpdWcCJLnOzSVZoLSTYAIkuU6hRRYobWyYAEmuc8viDCjts5gASa5T9FUmKG37mABJrlNsnglKu1AmQJLrlJhngN6mWA90ShdngN4eXWYgGjpli06D3pWBzEA0dG4v/BFUbzDUrlMuAFG9UJENiJJOxYJ00L7fUbVOpVk6ZLhuUq9OlVka5Ln9UqnOnS/TINtlnBp1qk1TIefdoOp0akxTIPNVpbp07s5PAZObUwW+d/5Vp3ZeMhhe5CphkiDr1AlASrhXlrnB+Hid+3OToIprblY69XNOgesQdBoEIK5D0HkwOxGidZh0hrpEhE7jrEQoeQqVNiJ0Hs1MgOhfluqAROg0zYyHMmd0GhGh0zwjHqK/yqoDEqHTMj0Ouvxn6b3OYwFIUQ0GvYjTaZ0WC13eOyoCEqfz1CQWOr4G9VunzSQGur+V9VinfWo0dJ8kFA6ki84z42hIMmfpq06HcRSYtF9q0emcEgUJZ3T903kxORKSNxhq/yqP1OmaFAEa/Y7e6HQLQPTaL7W8lQk6LyeGg3Y3qOQ56391eozCIU9zqqgG4+N1eo3CIHOvzLAbFKHzakIoGLbuo0IR3brrotNnGAr93knoqPPGMARch6DT/0UIuA5BZ8DgJLgOQWfQQAOuQ9B5O14DrkPQGRoXDK5D0HkvAHEdgs6vY4PAdQg6v30eBK5D0Pl9TCC4DkHnjzEB4DoEnT8/CwDXIeh8+NQfXIeg85cAxHUIOsOfnPgbtWtwjIqofQcAAAAASUVORK5CYII=",
);

// A mix of pictured and pictureless members exercises both image and initial fallbacks.
export const PEOPLE: ReadonlyArray<AvatarStackPerson> = [
  { key: "alice", name: "Alice", src: AVATAR_SRC },
  { key: "bob", name: "Bob" },
  { key: "carol", name: "Carol", src: AVATAR_SRC },
  { key: "dan", name: "Dan" },
  { key: "erin", name: "Erin" },
  { key: "fred", name: "Fred" },
  { key: "gwen", name: "Gwen" },
  { key: "hank", name: "Hank" },
  { key: "iris", name: "Iris" },
  { key: "jack", name: "Jack" },
];
