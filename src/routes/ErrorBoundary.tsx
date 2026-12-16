import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

// material-ui
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';

// third party
import { FormattedMessage } from 'react-intl';

// ==============================|| ELEMENT ERROR - COMMON ||============================== //

export default function ErrorBoundary() {
  const error = useRouteError();

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      return (
        <Alert color="error">
          <FormattedMessage id="errors.e404" />
        </Alert>
      );
    }

    if (error.status === 401) {
      return (
        <Alert color="error">
          <FormattedMessage id="errors.e401" />
        </Alert>
      );
    }

    if (error.status === 503) {
      return (
        <Alert color="error">
          <FormattedMessage id="errors.e503" />
        </Alert>
      );
    }

    if (error.status === 418) {
      return (
        <Alert color="error">
          <FormattedMessage id="errors.e418" />
        </Alert>
      );
    }
  }

  // A render error (not a route response): keep the details in the console for whoever reports it.
  console.error(error);
  return (
    <Alert
      color="error"
      action={
        <Button color="inherit" size="small" onClick={() => window.location.reload()}>
          <FormattedMessage id="errors.reload" />
        </Button>
      }
    >
      <FormattedMessage id="errors.unexpected" />
    </Alert>
  );
}
