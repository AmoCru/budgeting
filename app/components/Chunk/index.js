// @flow
import * as React from 'react';
import Loading from 'components/Loading';
import { t } from 'utils/i18n';
import styles from './style.scss';

type ChunkProps = {
  load: () => Promise<any>,
};

type ChunkState = {
  LoadedComponent: ?React.ComponentType<any>,
  error: boolean,
};

class Chunk extends React.Component<ChunkProps, ChunkState> {
  state = {
    LoadedComponent: null,
    error: false,
  };

  componentWillMount() {
    this.load(this.props);
  }

  componentWillReceiveProps(nextProps: ChunkProps) {
    if (nextProps.load !== this.props.load) {
      this.load(nextProps);
    }
  }

  load(props: ChunkProps) {
    this.setState({
      LoadedComponent: null,
      error: false,
    });

    props
      .load()
      .then(mod => {
        this.setState({
          // handle both es imports and cjs
          LoadedComponent: mod.default ? mod.default : mod,
          error: false,
        });
      })
      .catch(() => {
        this.setState({ error: true });
      });
  }

  render() {
    const { LoadedComponent, error } = this.state;

    if (error) {
      return (
        <div className={styles.error} role="alert">
          <p>{t('Unable to load this section.')}</p>
          <button type="button" onClick={() => this.load(this.props)}>
            {t('Retry')}
          </button>
        </div>
      );
    }

    const otherProps = Object.assign({}, this.props);
    delete otherProps.load;

    return LoadedComponent ? <LoadedComponent {...otherProps} /> : <Loading />;
  }
}

export default Chunk;
