import { Link } from "react-router-dom";
import { Container } from "../components/ui";

export default function NotFound() {
  return (
    <Container className="text-center">
      <p className="font-mono text-display-lg text-primary tabular-nums">404</p>
      <h1 className="mt-4 text-headline-md">Page not found</h1>
      <p className="mt-2 text-ink-500">The page you are looking for doesn't exist.</p>
      <Link to="/" className="btn btn-primary mt-6">
        Back to home
      </Link>
    </Container>
  );
}
