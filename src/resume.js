// Every word of the CV lives here. The 3D view, the text view and the printed page all read it.

export const PERSON = {
  name: 'Ahmad Fozail Amiri',
  title: 'Cloud & DevOps engineer',
  updated: 'March 25, 2026',
  place: 'Herat',
  country: 'Afghanistan',
  zone: 'Asia/Kabul',
  coords: '34.35° N, 62.20° E',
  email: 'fozail23@proton.me',
  phone: '+93 728651703',
  linkedin: 'https://www.linkedin.com/in/ahmad-fozail-amiri',
  github: 'https://github.com/fozael',
  open: 'Open to staff DevOps and cloud roles',
  headline: 'Let’s talk about your infrastructure.',
  about: 'I work remotely from Herat, with teams anywhere.',
}

// Service coordinates place each node on the role's system map (x -422..410, y -172..172).
const flow = [['ci', 'primary'], ['iac', 'edge'], ['edge', 'auth'], ['edge', 'primary'], ['edge', 'standby'], ['store', 'edge'], ['auth', 'data'], ['primary', 'data'], ['primary', 'watch'], ['standby', 'watch']]

export const ROLES = [
  {
    id: 'ezforensics', name: 'EzForensics', org: 'EzForensics.com', role: 'Azure DevOps Engineer', years: '2024 to present', short: '2024 to now',
    where: 'United States, remote', platform: 'Azure', sculpture: 'A fingerprint',
    headline: 'Production Kubernetes on Azure.',
    summary: 'I run the Azure side of EzForensics with their engineers in the United States: the clusters, the pipelines that ship to them, and the monitoring that watches both.',
    built: [
      'Deployed and scaled containerized applications on Azure Kubernetes Service and Azure Container Registry.',
      'Designed and managed the Azure DevOps repositories, build definitions and multi-stage Azure Pipelines.',
      'Provisioned Azure infrastructure with Terraform and automated server configuration with Ansible.',
      'Secured secrets in Key Vault and governed identity and access with Entra ID and RBAC.',
      'Set up end-to-end observability with Azure Monitor, Log Analytics and Application Insights.',
    ],
    led: 'Streamlined CI/CD to shorten release cycles and raise code quality through automated testing gates. Built the monitoring, alerting and logging that keep the platform highly available.',
    worked: 'Coordinated directly with US engineering teams to line DevOps work up with release schedules. Wrote and maintained the pipeline guides, infrastructure runbooks and operational standards.',
    stack: ['AKS', 'ACR', 'Azure Pipelines', 'Terraform', 'Ansible', 'Key Vault', 'Entra ID', 'Azure Monitor', 'App Insights'],
    services: [
      { k: 'ci', x: -422, y: -114, name: 'Azure Pipelines', desc: 'Multi-stage builds with automated testing gates.' },
      { k: 'iac', x: -422, y: 114, name: 'Terraform', desc: 'Azure infrastructure as code, paired with Ansible for configuration.' },
      { k: 'edge', x: -172, y: 0, name: 'Ingress', desc: 'Terminates TLS and spreads traffic across the AKS services.' },
      { k: 'auth', x: 116, y: -162, name: 'Entra ID', desc: 'Role-based access for services and operators.' },
      { k: 'primary', x: 142, y: 0, name: 'API on AKS', desc: 'The core containerized service.' },
      { k: 'standby', x: 116, y: 162, name: 'Workers on AKS', desc: 'An autoscaled pool pulling images from ACR. Takes over when the API pool is down.' },
      { k: 'store', x: -172, y: 172, name: 'Key Vault', desc: 'Secrets, certificates and connection strings.' },
      { k: 'data', x: 410, y: -114, name: 'Flexible MySQL', desc: 'Managed Azure MySQL behind the application.' },
      { k: 'watch', x: 410, y: 114, name: 'Azure Monitor', desc: 'Telemetry and alerting with Log Analytics and Application Insights.' },
    ],
    flow,
  },
  {
    id: 'movie-af', name: 'movie.af', org: 'movie.af', role: 'Private Cloud Architect, part-time', years: '2024 to 2025', short: '2024 to 2025',
    where: 'Afghanistan, on site', platform: 'VMware and Kubernetes', sculpture: 'A clapperboard',
    headline: 'A private cloud, from bare metal up.',
    summary: 'I designed and deployed movie.af’s private cloud on VMware and Kubernetes, then ran it through its full lifecycle while training the interns who worked on it.',
    built: [
      'Architected and deployed a secure, scalable private cloud on VMware virtualization and Kubernetes.',
      'Engineered the environments for high availability, throughput and data protection.',
      'Tuned compute and storage allocation for continuous workload growth.',
    ],
    led: 'Supervised and mentored two to three engineering interns in virtualization, containerization and system maintenance. Owned deployment and lifecycle management end to end.',
    worked: 'Worked with internal teams to write and enforce cloud security standards and access policies. Kept reliability steady with performance reports, incident playbooks and clear documentation.',
    stack: ['VMware', 'Kubernetes', 'Helm', 'High availability', 'Access control', 'Data protection', 'Incident response'],
    services: [
      { k: 'ci', x: -422, y: -114, name: 'Edge proxy', desc: 'Nginx reverse proxy and TLS in front of the private cloud.' },
      { k: 'iac', x: -422, y: 114, name: 'Access policy', desc: 'Network segmentation and operator access control.' },
      { k: 'edge', x: -172, y: 0, name: 'VMware ESXi', desc: 'Redundant virtualization hosts on bare metal.' },
      { k: 'auth', x: 116, y: -162, name: 'Catalog API', desc: 'Metadata and search on private Kubernetes nodes.' },
      { k: 'primary', x: 142, y: 0, name: 'Streaming', desc: 'The main media delivery service.' },
      { k: 'standby', x: 116, y: 162, name: 'Transcoding', desc: 'A container pool that absorbs rerouted streaming load.' },
      { k: 'store', x: -172, y: 172, name: 'Helm', desc: 'Repeatable chart releases, taught to the interns.' },
      { k: 'data', x: 410, y: -114, name: 'Media store', desc: 'PostgreSQL and storage built for durability.' },
      { k: 'watch', x: 410, y: 114, name: 'Prometheus', desc: 'Metrics, incident tracking and reliability reports.' },
    ],
    flow: [['ci', 'edge'], ['iac', 'edge'], ['edge', 'auth'], ['edge', 'primary'], ['edge', 'standby'], ['store', 'edge'], ['auth', 'data'], ['primary', 'data'], ['primary', 'watch'], ['standby', 'watch']],
  },
  {
    id: 'expoprint', name: 'ExpoPrint', org: 'expoprint.io', role: 'AWS DevOps Engineer', years: '2022 to 2024', short: '2022 to 2024',
    where: 'United States, remote', platform: 'AWS', sculpture: 'An event tent',
    headline: 'AWS infrastructure, written as code.',
    summary: 'I designed, built and maintained ExpoPrint’s production AWS infrastructure and led the two DevOps engineers who looked after it with me.',
    built: [
      'Designed, developed and maintained production AWS cloud infrastructure.',
      'Automated CI/CD with GitHub Actions, for more frequent and more reliable deployments.',
      'Codified the infrastructure with AWS CDK.',
      'Configured real-time observability and alerting in New Relic.',
    ],
    led: 'Led a team of two DevOps engineers and mentored them on infrastructure as code and reliability. Introduced tooling and processes that raised velocity and lowered cloud operating costs.',
    worked: 'Worked closely with software engineers and leadership to keep the architecture in step with the product. Documented deployment workflows and performance benchmarks.',
    stack: ['AWS CDK', 'GitHub Actions', 'EC2', 'ECS', 'Lambda', 'VPC', 'Route 53', 'RDS and Aurora', 'S3', 'IAM', 'New Relic'],
    services: [
      { k: 'ci', x: -422, y: -114, name: 'GitHub Actions', desc: 'Tests, container builds and progressive deployments.' },
      { k: 'iac', x: -422, y: 114, name: 'AWS CDK', desc: 'Typed stacks that synthesize to CloudFormation.' },
      { k: 'edge', x: -172, y: 0, name: 'VPC and ELB', desc: 'Route 53 DNS and load balancing across availability zones.' },
      { k: 'auth', x: 116, y: -162, name: 'IAM and secrets', desc: 'Least-privilege roles, CloudTrail logs and Secrets Manager.' },
      { k: 'primary', x: 142, y: 0, name: 'Orders on ECS', desc: 'The autoscaled commerce service.' },
      { k: 'standby', x: 116, y: 162, name: 'Rendering on Lambda', desc: 'Event-driven print rendering that absorbs overflow and failover traffic.' },
      { k: 'store', x: -172, y: 172, name: 'ECR', desc: 'Private registry of versioned images.' },
      { k: 'data', x: 410, y: -114, name: 'Aurora and S3', desc: 'Highly available databases and print-asset storage.' },
      { k: 'watch', x: 410, y: 114, name: 'New Relic', desc: 'Performance monitoring and on-call alerts, with CloudWatch.' },
    ],
    flow,
  },
  {
    id: 'herat-university', name: 'Herat University', org: 'Herat University, Network Operations Center', role: 'DevOps Engineer', years: '2019 to 2022', short: '2019 to 2022',
    where: 'Herat, on site', platform: 'Networks and servers', sculpture: 'The Citadel of Herat',
    headline: 'The network a university runs on.',
    summary: 'I designed and deployed the core network and server backbone for Herat University, and led the four developers who built the campus software that ran on it.',
    built: [
      'Designed and deployed the core network and servers: MikroTik routers, Cisco switches and Hyper-V hosts.',
      'Automated server provisioning and routine maintenance with Ansible and Bash.',
      'Built monitoring and alerting with Prometheus, Grafana and Observium.',
      'Ran VLANs, NAT, DHCP, DNS, firewall policy and central RADIUS authentication for the campus.',
      'Managed Ubuntu and Windows Server fleets, with disaster recovery and patching procedures.',
    ],
    led: 'Led a team of four developers. Coordinated tasks, schedules and milestones to ship campus software and infrastructure on time.',
    worked: 'Worked directly with university clients, product managers and stakeholders to turn operational needs into clear architecture, with regular progress reports.',
    stack: ['MikroTik', 'Cisco', 'Hyper-V', 'Ansible', 'Bash', 'Prometheus', 'Grafana', 'Observium', 'RADIUS', 'Ubuntu', 'Windows Server'],
    services: [
      { k: 'ci', x: -422, y: 0, name: 'MikroTik core', desc: 'Campus routing, NAT, perimeter firewall and WAN uplinks.' },
      { k: 'edge', x: -172, y: -114, name: 'Cisco switches', desc: 'Switching fabric with separate academic and administrative VLANs.' },
      { k: 'store', x: -172, y: 114, name: 'RADIUS', desc: 'Central hotspot authentication, with DHCP and campus DNS.' },
      { k: 'auth', x: 117, y: -162, name: 'Ansible and Bash', desc: 'Provisioning, patching, backups and recovery.' },
      { k: 'primary', x: 117, y: 0, name: 'Hyper-V hosts', desc: 'Virtual machines for the academic systems.' },
      { k: 'standby', x: 117, y: 162, name: 'Ubuntu servers', desc: 'Hardened Linux servers running the campus web apps.' },
      { k: 'net', x: 410, y: -152, name: 'Observium', desc: 'Health of every switch, router and link.' },
      { k: 'data', x: 410, y: 0, name: 'Prometheus', desc: 'Host and service metrics with threshold alerts.' },
      { k: 'watch', x: 410, y: 152, name: 'Grafana', desc: 'NOC dashboards for uptime, latency and capacity.' },
    ],
    flow: [['ci', 'edge'], ['ci', 'store'], ['edge', 'auth'], ['edge', 'primary'], ['edge', 'standby'], ['store', 'primary'], ['auth', 'net'], ['primary', 'data'], ['standby', 'watch'], ['primary', 'watch']],
  },
]

// Every skill, by group. The plain page and the PDF list them all.
export const STACK = [
  { title: 'Cloud platforms', items: ['Microsoft Azure', 'Amazon Web Services', 'VMware', 'Oracle Cloud'] },
  { title: 'Azure', items: ['Azure DevOps', 'Azure Pipelines', 'Azure Repos', 'AKS', 'Container Registry', 'App Service', 'Functions', 'Azure Monitor', 'Log Analytics', 'Application Insights', 'Key Vault', 'Entra ID', 'Resource Manager', 'Flexible MySQL'] },
  { title: 'AWS', items: ['EC2', 'ECS', 'Lambda', 'AWS CDK', 'CloudFormation', 'ECR', 'S3', 'RDS', 'Aurora', 'CloudWatch', 'CloudTrail', 'Secrets Manager', 'IAM', 'VPC', 'Route 53', 'ELB', 'Auto Scaling'] },
  { title: 'DevOps and automation', items: ['Docker', 'Kubernetes', 'Helm', 'Terraform', 'Ansible', 'GitHub Actions', 'Azure Pipelines', 'AWS CDK', 'CI/CD automation', 'GitOps'] },
  { title: 'Databases', items: ['PostgreSQL', 'MySQL', 'MongoDB', 'AWS RDS', 'AWS Aurora', 'Azure Flexible MySQL', 'Snowflake'] },
  { title: 'Security and networking', items: ['Network+', 'Security+', 'CEH', 'CCNA 200-301', 'LPIC-1', 'MCSA 2016', 'Kali Linux', 'Nmap', 'Wireshark'] },
  { title: 'Observability', items: ['Prometheus', 'Grafana', 'New Relic', 'Observium', 'Headlamp', 'Azure Monitor', 'Log Analytics'] },
  { title: 'Languages', items: ['Python', 'Go', 'Bash', 'Shell scripting', 'TypeScript', 'JavaScript', 'PHP', 'C'] },
  { title: 'Web', items: ['React', 'Next.js', 'NestJS', 'Django', 'Flask', 'Strapi', 'GraphQL', 'Tailwind CSS', 'WordPress', 'Web3'] },
  { title: 'Collaboration and design', items: ['Git', 'GitHub', 'Jira', 'Notion', 'Slack', 'Figma', 'UI/UX design', 'Photoshop'] },
]

/** The three racks you can open in the server room. */
export const RACKS = [
  { title: 'Azure', items: ['AKS', 'Azure DevOps', 'Azure Pipelines', 'App Service', 'Functions', 'Key Vault', 'Entra ID', 'Azure Monitor'], info: 'Runs EzForensics: AKS, Pipelines, Key Vault.' },
  { title: 'AWS', items: ['ECS', 'EC2', 'Lambda', 'AWS CDK', 'S3', 'Aurora', 'IAM', 'CloudWatch'], info: 'Ran ExpoPrint, written as code in CDK.' },
  { title: 'DevOps', items: ['Kubernetes', 'Docker', 'Helm', 'Terraform', 'Ansible', 'GitHub Actions', 'GitOps', 'CI/CD'], info: 'Terraform, Ansible, Docker and Kubernetes.' },
]

export const RECORD = [
  {
    title: 'Education', rows: [
      { when: '2021', what: 'B.Sc. in Computer Science', where: 'Herat University', note: 'Thesis: Interconnection Multi-Blockchain. Supervisor: Kamran Hossaini.' },
    ],
  },
  {
    title: 'Teaching', rows: [
      { when: '2020 to 2021', what: 'Contract Lecturer, Network Security I', where: 'Herat University' },
      { when: '2019 to 2020', what: 'Teaching Assistant, Network Programming I lab', where: 'Herat University' },
    ],
  },
  {
    title: 'Certifications', rows: [
      { when: 'Certified', what: 'CompTIA Network+, CompTIA Security+, Certified Ethical Hacker (CEH)' },
      { when: 'Trained', what: 'Cisco CCNA 200-301, Linux LPIC-1, Windows Server MCSA 2016' },
    ],
  },
  {
    title: 'Courses and community', rows: [
      { when: '2021', what: 'Event volunteer, Hult Prize Impact Summit', where: 'Herat' },
      { when: '2019', what: 'Network Administrator’s Program, grade A', where: 'ITCH, Herat University' },
      { when: '2019', what: 'Web Design and Development, grade B', where: 'ITCH, Herat University' },
      { when: '2019', what: 'Intermediate English certificate', where: 'Lincoln Learning Centers, Herat' },
    ],
  },
]
