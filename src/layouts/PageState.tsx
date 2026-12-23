import React, { useContext } from 'react';
import { Button, Loading } from 'tdesign-react';
import RootContext from './rootContext';

type Props = { message?: string; retry?: () => void };

export default function PageState({ message, retry }: Props) {
  const { currentLang } = useContext(RootContext);
  return (
    <div className="page-state" role={retry ? 'alert' : 'status'}>
      {message || <Loading text={currentLang.common.loading} />}
      {retry && (
        <Button variant="outline" onClick={retry}>
          {currentLang.common.retry}
        </Button>
      )}
    </div>
  );
}
