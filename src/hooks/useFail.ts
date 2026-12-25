import { useCallback } from "react";
import { apiMsg } from "../shared";
import { useAppDispatch } from "../store/hooks";
import { setErr, setTip } from "../store/slices/ui";

export function useFail() {
  const dispatch = useAppDispatch();
  /* ----- world mutations ----- */
  const fail = useCallback(
    async (e: unknown, cid?: string, shared?: "private" | "shared") => {
      dispatch(setErr(await apiMsg(e, cid, shared)));
      dispatch(setTip("apierr"));
    },
    [],
  );
  return { fail };
}
