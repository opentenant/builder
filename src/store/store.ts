import { combineReducers, configureStore } from "@reduxjs/toolkit";
import clusterReducer from "./slices/cluster";
import uiReducer from "./slices/ui";

export const store = configureStore({
  reducer: combineReducers({
    cluster: clusterReducer,
    ui: uiReducer,
  }),
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      immutableCheck: false,
      serializableCheck: false,
    }),
});

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>;
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch;
