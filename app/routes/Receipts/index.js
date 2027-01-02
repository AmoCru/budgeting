// @flow
import React from 'react';

import Chunk from 'components/Chunk';

const loadReceiptsContainer = () =>
  import('containers/Receipts' /* webpackChunkName: "receipts", webpackPrefetch: true */);

const Receipts = () => <Chunk load={loadReceiptsContainer} />;

export default Receipts;
