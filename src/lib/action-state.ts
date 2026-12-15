export type ActionState = {
  status: "idle" | "success" | "error" | "warning";
  message: string;
};

export const initialActionState: ActionState = {
  status: "idle",
  message: "",
};
