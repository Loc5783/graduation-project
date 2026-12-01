const staticConfig = require('./app.json');

module.exports = () => {
  const expo = staticConfig.expo;

  return {
    ...expo,
    android: {
      ...expo.android,
      googleServicesFile:
        process.env.GOOGLE_SERVICES_JSON || expo.android.googleServicesFile,
    },
  };
};
