import { Navbar } from 'nextra-theme-docs';

const config = {
  darkMode: true,
  docsRepositoryBase: 'https://github.com/shipshitdev/shipcut/tree/master/apps/docs',
  editLink: 'Edit this page',
  feedback: {
    content: 'Question? Give us feedback',
  },
  navbar: (
    <Navbar
      logo={<span style={{ fontWeight: 700, letterSpacing: '-0.02em' }}>ShipCut</span>}
      projectLink="https://github.com/shipshitdev/shipcut"
    />
  ),
};

export default config;
