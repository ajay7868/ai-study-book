const { getProductionMongoUriIssues } = require('../src/utils/validateMongoUri');

describe('getProductionMongoUriIssues', () => {
  it('accepts a typical Atlas SRV URI', () => {
    const uri =
      'mongodb+srv://study_pathshala_admin:Study%402498@study-pathshala.sttohyl.mongodb.net/studywithpathshala?retryWrites=true&w=majority&appName=study-pathshala';
    expect(getProductionMongoUriIssues(uri)).toEqual([]);
  });

  it('rejects localhost', () => {
    expect(getProductionMongoUriIssues('mongodb://localhost:27017/db').length).toBeGreaterThan(0);
  });

  it('rejects 127.0.0.1', () => {
    expect(getProductionMongoUriIssues('mongodb://127.0.0.1:27017/db').length).toBeGreaterThan(0);
  });

  it('rejects angle-bracket placeholders', () => {
    expect(
      getProductionMongoUriIssues(
        'mongodb+srv://user:<ENCODED_DB_PASSWORD>@cluster.mongodb.net/db?retryWrites=true&w=majority'
      ).length
    ).toBeGreaterThan(0);
  });

  it('rejects non-SRV mongodb:// remote URIs in production rules', () => {
    const issues = getProductionMongoUriIssues('mongodb://user:pass@ec2-1-2-3-4.compute.amazonaws.com:27017/db');
    expect(issues.some((m) => m.includes('mongodb+srv'))).toBe(true);
  });

  it('rejects empty and invalid protocol', () => {
    expect(getProductionMongoUriIssues('').length).toBeGreaterThan(0);
    expect(getProductionMongoUriIssues('postgres://...').length).toBeGreaterThan(0);
  });
});
