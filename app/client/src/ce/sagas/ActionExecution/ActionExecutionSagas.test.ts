import { runSaga } from "redux-saga";
import { executeAppAction } from "./ActionExecutionSagas";
import { evaluateAndExecuteDynamicTrigger } from "sagas/EvaluationsSaga";

jest.mock("sagas/EvaluationsSaga", () => ({
  ...jest.requireActual("sagas/EvaluationsSaga"),
  evaluateAndExecuteDynamicTrigger: jest.fn(),
}));

const evaluate = evaluateAndExecuteDynamicTrigger as unknown as jest.Mock;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const payload = (id = "button-1"): any => ({
  callbackData: [],
  dynamicString: "{{Api1.run()}}",
  event: { type: "ON_CLICK" },
  source: { id, name: id },
  triggerPropertyName: "onClick",
});

const run = async (p: unknown) =>
  runSaga(
    { dispatch: () => undefined, getState: () => ({}) },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    executeAppAction as any,
    p,
  ).toPromise();

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => (resolve = r));

  return { promise, resolve };
}

describe("executeAppAction duplicate execution prevention", () => {
  beforeEach(() => evaluate.mockReset());

  it("ignores a repeated trigger while the same one is still running", async () => {
    const first = deferred<string>();

    evaluate.mockReturnValue(first.promise);

    const firstRun = run(payload());

    await run(payload());
    expect(evaluate).toHaveBeenCalledTimes(1);

    first.resolve("done");
    await expect(firstRun).resolves.toBe("done");
  });

  it("runs again after a success and after a failure", async () => {
    evaluate
      .mockResolvedValueOnce("ok")
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("retry");

    await expect(run(payload())).resolves.toBe("ok");
    await expect(run(payload())).rejects.toThrow("boom");
    await expect(run(payload())).resolves.toBe("retry");
    expect(evaluate).toHaveBeenCalledTimes(3);
  });

  it("does not block a different widget", async () => {
    const one = deferred<string>();
    const two = deferred<string>();

    evaluate.mockReturnValueOnce(one.promise).mockReturnValueOnce(two.promise);

    const runOne = run(payload("button-1"));
    const runTwo = run(payload("button-2"));

    expect(evaluate).toHaveBeenCalledTimes(2);

    one.resolve("a");
    two.resolve("b");
    await expect(runOne).resolves.toBe("a");
    await expect(runTwo).resolves.toBe("b");
  });
});
