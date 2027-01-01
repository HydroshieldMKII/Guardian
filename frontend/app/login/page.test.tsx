import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "@/app/login/page";

const retryConnection = jest.fn();
let auth = {
  isLoading: false,
  isAuthenticated: false,
  backendError: null as string | null,
};
jest.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ ...auth, retryConnection }),
}));

const toggleTheme = jest.fn();
let theme = "light";
jest.mock("@/hooks/use-theme", () => ({
  useTheme: () => ({ theme, toggleTheme }),
}));

jest.mock("@/components/login/LoginForm", () => ({
  LoginForm: ({ theme }: { theme: string }) => <p>{`form:${theme}`}</p>,
}));

jest.mock("@/components/error-handler", () => ({
  ErrorHandler: ({
    backendError,
    onRetry,
  }: {
    backendError: string;
    onRetry: () => void;
  }) => <button onClick={onRetry}>{backendError}</button>,
}));

beforeEach(() => {
  jest.clearAllMocks();
  theme = "light";
  auth = { isLoading: false, isAuthenticated: false, backendError: null };
});

describe("LoginPage", () => {
  it("shows a loader while checking the session", () => {
    auth.isLoading = true;
    render(<LoginPage />);

    expect(screen.queryByText(/form:/)).toBeNull();
  });

  it("offers a retry when the backend is unreachable", async () => {
    auth.backendError = "Backend unavailable";
    render(<LoginPage />);

    await userEvent.click(
      screen.getByRole("button", { name: "Backend unavailable" }),
    );
    expect(retryConnection).toHaveBeenCalled();
  });

  it("keeps a loader up while redirecting once signed in", () => {
    auth.isAuthenticated = true;
    render(<LoginPage />);

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(screen.queryByText(/form:/)).toBeNull();
  });

  it("anchors the sign-in card to the top so it does not jump", () => {
    render(<LoginPage />);

    expect(screen.getByRole("main")).toHaveClass("items-start");
  });

  it("shows the sign-in card with the current theme", () => {
    render(<LoginPage />);

    expect(screen.getByText("Sign in to your account")).toBeInTheDocument();
    expect(screen.getByText("form:light")).toBeInTheDocument();
  });

  it("says so when the session has expired", () => {
    window.history.replaceState(null, "", "/login?expired=1");
    render(<LoginPage />);

    expect(
      screen.getByText("Your session has expired. Please sign in again."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sign in to your account")).toBeNull();
    window.history.replaceState(null, "", "/");
  });

  it("toggles the theme", async () => {
    theme = "dark";
    render(<LoginPage />);

    await userEvent.click(screen.getByRole("button", { name: "Toggle theme" }));
    expect(toggleTheme).toHaveBeenCalled();
    expect(screen.getByText("form:dark")).toBeInTheDocument();
  });
});
