type ErrorScreenProps = {
  message: string;
  onRetry: () => void;
};

export default function ErrorScreen({ message, onRetry }: ErrorScreenProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas p-6">
      <p className="text-bad" role="alert">
        {message}
      </p>
      <button className="btn" onClick={onRetry} type="button">
        retry
      </button>
    </main>
  );
}
