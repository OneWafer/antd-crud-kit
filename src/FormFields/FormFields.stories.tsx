import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Form, Input, Switch, Typography } from 'antd'
import { useState } from 'react'
import { FormFields } from './index'

interface AccountValues {
	nickname?: string
	enabled?: boolean
	email?: string
	password?: string
}

const meta = {
	title: '表单/FormFields',
	component: FormFields<AccountValues>,
	parameters: {
		docs: {
			description: {
				component:
					'独立字段组，不创建 Form。多个 FormFields 共享最近的 antd Form 实例、初始值、校验和提交；支持 Grid/Flex、条件字段和 Form.List。需要引入 antd-crud-kit/style.css。'
			}
		}
	}
} satisfies Meta<typeof FormFields<AccountValues>>

export default meta

type Story = StoryObj<typeof meta>

export const Basic: Story = {
	name: '共享 Form 的独立字段组',
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Button, Form, Input, Switch, Typography } from 'antd'
import { useState } from 'react'
import { FormFields } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface AccountValues {
  nickname?: string
  enabled?: boolean
  email?: string
  password?: string
}

export default function GroupedForm() {
  const [submitted, setSubmitted] = useState<AccountValues>()
  return (
    <Form<AccountValues> layout='vertical' initialValues={{ enabled: true }}
      onFinish={values => setSubmitted({ ...values, password: values.password ? '已填写（不展示密码）' : undefined })}>
      <Typography.Title level={5}>账号资料</Typography.Title>
      <FormFields<AccountValues> fields={[
        { name: 'nickname', label: '昵称', widget: Input, rules: [{ required: true, message: '请输入昵称' }] },
        { name: 'enabled', label: '启用账号', widget: Switch }
      ]} />
      <Typography.Title level={5}>登录与通知</Typography.Title>
      <FormFields<AccountValues> display='flex' fields={[
        { name: 'email', label: '通知邮箱', widget: Input, rules: [{ type: 'email', message: '请输入有效邮箱' }] },
        { name: 'password', label: '密码', widget: 'PasswordInput', style: { width: 360 }, widgetProps: { length: 12 },
          condition: { key: 'enabled', callback: value => value === true },
          rules: [{ required: true, message: '请输入或生成密码' }] }
      ]} />
      <Button type='primary' htmlType='submit'>提交全部字段</Button>
      {submitted && <section aria-label='提交结果'><pre>{JSON.stringify(submitted, null, 2)}</pre></section>}
    </Form>
  )
}`
			}
		}
	},
	render: () => {
		const [submitted, setSubmitted] = useState<AccountValues>()
		return (
			<Form<AccountValues>
				layout='vertical'
				initialValues={{ enabled: true }}
				onFinish={values => setSubmitted({ ...values, password: values.password ? '已填写（不展示密码）' : undefined })}
			>
				<Typography.Title level={5}>账号资料</Typography.Title>
				<FormFields<AccountValues>
					fields={[
						{ name: 'nickname', label: '昵称', widget: Input, rules: [{ required: true, message: '请输入昵称' }] },
						{ name: 'enabled', label: '启用账号', widget: Switch }
					]}
				/>
				<Typography.Title level={5}>登录与通知</Typography.Title>
				<FormFields<AccountValues>
					display='flex'
					fields={[
						{ name: 'email', label: '通知邮箱', widget: Input, rules: [{ type: 'email', message: '请输入有效邮箱' }] },
						{
							name: 'password',
							label: '密码',
							widget: 'PasswordInput',
							style: { width: 360 },
							widgetProps: { length: 12 },
							condition: { key: 'enabled', callback: value => value === true },
							rules: [{ required: true, message: '请输入或生成密码' }]
						}
					]}
				/>
				<Button type='primary' htmlType='submit'>
					提交全部字段
				</Button>
				{submitted && (
					<section aria-label='提交结果'>
						<pre>{JSON.stringify(submitted, null, 2)}</pre>
					</section>
				)}
			</Form>
		)
	}
}
