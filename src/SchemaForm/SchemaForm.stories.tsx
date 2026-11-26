import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Form, Input } from 'antd'
import { useState } from 'react'
import type { FormField } from '../FormFields'
import { SchemaForm } from './index'

interface UserValues {
	nickname: string
	password?: string
	name: string
	account_type: string
	company_name?: string
	notify: string[]
	digest_mode: string
	digest_days?: string[]
	enabled: number
	bio?: string
}

const editFields = (onModeChange?: (mode: string) => void) =>
	[
		{ name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] },
		{ name: 'password', label: '密码', widget: 'PasswordInput', widgetProps: { length: 12 } },
		{ name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
		{
			name: 'account_type',
			label: '账号类型',
			widget: 'Select',
			widgetProps: {
				options: [
					{ type_name: '个人用户', type_id: 'personal' },
					{ type_name: '企业用户', type_id: 'company' }
				],
				fieldNames: { label: 'type_name', value: 'type_id' }
			},
			rules: [{ required: true, message: '请选择账号类型' }]
		},
		{
			name: 'company_name',
			label: '企业名称',
			widget: 'Select',
			condition: { key: 'account_type', callback: (value: string) => value === 'company' },
			widgetProps: {
				options: [{ company_name: '示例企业' }],
				fieldNames: { label: 'company_name', value: 'company_name' }
			},
			rules: [{ required: true, message: '请选择企业' }]
		},
		{
			name: 'notify',
			label: '通知方式',
			widget: 'CheckboxGroup',
			widgetProps: {
				options: [
					{ label: '短信', value: 'sms' },
					{ label: '邮件', value: 'email' }
				]
			}
		},
		{
			name: 'digest_mode',
			label: '摘要频率',
			widget: 'RadioGroup',
			initialValue: 'daily',
			widgetProps: {
				options: [
					{ label: '每日摘要', value: 'daily' },
					{ label: '自定义', value: 'custom' }
				],
				onChange: event => onModeChange?.(event.target.value)
			}
		},
		{
			name: 'digest_days',
			label: '自定义星期',
			widget: 'CheckboxGroup',
			block: true,
			condition: { key: 'digest_mode', callback: (value: string) => value === 'custom' },
			widgetProps: {
				options: [
					{ label: '周一', value: 'mon' },
					{ label: '周三', value: 'wed' },
					{ label: '周五', value: 'fri' }
				]
			}
		},
		{
			name: 'enabled',
			label: '启用状态',
			widget: 'Switch',
			initialValue: 0,
			getValueProps: value => ({ checked: value === 1 }),
			normalize: value => (value ? 1 : 0)
		},
		{ name: 'bio', label: '个人简介', widget: 'TextArea', block: true, widgetProps: { rows: 3 } }
	] satisfies FormField<UserValues>[]

const meta = {
	title: '表单/SchemaForm',
	component: SchemaForm<UserValues>,
	parameters: {
		docs: {
			description: {
				component:
					'通过 fields 配置控件、校验、联动与布局；display 支持 Grid 与 Flex，widget 支持名称或直接传组件。自定义名称通过 widgets 注入，内置 PasswordInput 支持密码生成。使用时引入 antd-crud-kit/style.css。示例数据为虚构数据。'
			}
		}
	}
} satisfies Meta<typeof SchemaForm<UserValues>>

export default meta

type Story = StoryObj<typeof meta>

export const Basic: Story = {
	name: '最小表单与校验',
	args: {
		layout: 'vertical',
		columns: 2,
		fields: [
			{ name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] },
			{ name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] }
		]
	},
	render: args => {
		const [submitted, setSubmitted] = useState<UserValues>()
		return (
			<SchemaForm {...args} onFinish={setSubmitted}>
				<Button type='primary' htmlType='submit'>
					保存
				</Button>
				{submitted && (
					<section aria-label='提交结果'>
						<pre>{JSON.stringify(submitted, null, 2)}</pre>
					</section>
				)}
			</SchemaForm>
		)
	},
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Button } from 'antd'
import { useState } from 'react'
import { SchemaForm } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface Values { nickname: string; name: string }
export default function BasicForm() {
  const [submitted, setSubmitted] = useState<Values>()
  return <SchemaForm<Values> layout='vertical' columns={2} fields={[
    { name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] },
    { name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] }
  ]} onFinish={setSubmitted}>
    <Button type='primary' htmlType='submit'>保存</Button>
    {submitted && <pre>{JSON.stringify(submitted, null, 2)}</pre>}
  </SchemaForm>
}`
			}
		}
	}
}

export const Advanced: Story = {
	name: '账号设置与字段联动',
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Button, Form } from 'antd'
import { useState } from 'react'
import type { FormField } from 'antd-crud-kit'
import { SchemaForm } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface UserValues {
  nickname: string
  password?: string
  name: string
  account_type: string
  company_name?: string
  notify: string[]
  digest_mode: string
  digest_days?: string[]
  enabled: number
  bio?: string
}

const editFields = (onModeChange?: (mode: string) => void) =>
  [
    { name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] },
    { name: 'password', label: '密码', widget: 'PasswordInput', widgetProps: { length: 12 } },
    { name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
    {
      name: 'account_type',
      label: '账号类型',
      widget: 'Select',
      widgetProps: {
        options: [
          { type_name: '个人用户', type_id: 'personal' },
          { type_name: '企业用户', type_id: 'company' }
        ],
        fieldNames: { label: 'type_name', value: 'type_id' }
      },
      rules: [{ required: true, message: '请选择账号类型' }]
    },
    {
      name: 'company_name',
      label: '企业名称',
      widget: 'Select',
      condition: { key: 'account_type', callback: (value: string) => value === 'company' },
      widgetProps: {
        options: [{ company_name: '示例企业' }],
        fieldNames: { label: 'company_name', value: 'company_name' }
      },
      rules: [{ required: true, message: '请选择企业' }]
    },
    {
      name: 'notify',
      label: '通知方式',
      widget: 'CheckboxGroup',
      widgetProps: {
        options: [
          { label: '短信', value: 'sms' },
          { label: '邮件', value: 'email' }
        ]
      }
    },
    {
      name: 'digest_mode',
      label: '摘要频率',
      widget: 'RadioGroup',
      initialValue: 'daily',
      widgetProps: {
        options: [
          { label: '每日摘要', value: 'daily' },
          { label: '自定义', value: 'custom' }
        ],
        onChange: event => onModeChange?.(event.target.value)
      }
    },
    {
      name: 'digest_days',
      label: '自定义星期',
      widget: 'CheckboxGroup',
      block: true,
      condition: { key: 'digest_mode', callback: (value: string) => value === 'custom' },
      widgetProps: {
        options: [
          { label: '周一', value: 'mon' },
          { label: '周三', value: 'wed' },
          { label: '周五', value: 'fri' }
        ]
      }
    },
    {
      name: 'enabled',
      label: '启用状态',
      widget: 'Switch',
      initialValue: 0,
      getValueProps: value => ({ checked: value === 1 }),
      normalize: value => (value ? 1 : 0)
    },
    { name: 'bio', label: '个人简介', widget: 'TextArea', block: true, widgetProps: { rows: 3 } }
  ] satisfies FormField<UserValues>[]

export default function UserForm() {
  const [form] = Form.useForm<UserValues>()
  const [submitted, setSubmitted] = useState<UserValues>()

  return (
    <SchemaForm<UserValues>
      form={form}
      layout='vertical'
      columns={2}
      initialValues={{ nickname: 'demo', name: '示例用户', account_type: 'personal', notify: [] }}
      fields={editFields(mode => {
        if (mode === 'custom') form.setFieldsValue({ digest_days: ['mon'] })
      })}
      onFinish={values =>
        setSubmitted({ ...values, password: values.password ? '已填写（不展示密码）' : undefined })
      }
    >
      <Button type='primary' htmlType='submit'>
        提交配置表单
      </Button>
      {submitted && (
        <section aria-label='提交结果'>
          <pre>{JSON.stringify(submitted, null, 2)}</pre>
        </section>
      )}
    </SchemaForm>
  )
}`
			}
		}
	},
	args: {
		layout: 'vertical',
		columns: 2,
		fields: editFields(),
		initialValues: { nickname: 'demo', name: '示例用户', account_type: 'personal', notify: [] }
	},
	render: args => {
		const [form] = Form.useForm<UserValues>()
		const [submitted, setSubmitted] = useState<UserValues>()

		return (
			<SchemaForm<UserValues>
				{...args}
				form={form}
				fields={editFields(mode => {
					if (mode === 'custom') form.setFieldsValue({ digest_days: ['mon'] })
				})}
				onFinish={values => setSubmitted({ ...values, password: values.password ? '已填写（不展示密码）' : undefined })}
			>
				<Button type='primary' htmlType='submit'>
					提交配置表单
				</Button>
				{submitted && (
					<section aria-label='提交结果'>
						<pre>{JSON.stringify(submitted, null, 2)}</pre>
					</section>
				)}
			</SchemaForm>
		)
	}
}

export const Flex: Story = {
	name: 'Flex 布局与直接组件',
	parameters: {
		docs: {
			description: {
				story: 'Flex 自动换行，字段默认宽 240px，可通过 style.width 覆盖；block 独占整行。直接传组件无需 widgets 注册。'
			},
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Button, Input } from 'antd'
import { SchemaForm } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

export default function FlexForm() {
  return (
    <SchemaForm display='flex' layout='vertical' fields={[
      { name: 'nickname', label: '昵称', widget: Input, rules: [{ required: true, message: '请输入昵称' }] },
      { name: 'password', label: '密码', widget: 'PasswordInput', style: { width: 360 }, widgetProps: { length: 12 }, rules: [{ required: true, message: '请输入或生成密码' }] },
      { name: 'bio', label: '个人简介', widget: Input.TextArea, block: true, widgetProps: { rows: 3 } }
    ]}>
      <Button type='primary' htmlType='submit'>校验表单</Button>
    </SchemaForm>
  )
}`
			}
		}
	},
	args: {
		display: 'flex',
		layout: 'vertical',
		fields: [
			{ name: 'nickname', label: '昵称', widget: Input, rules: [{ required: true, message: '请输入昵称' }] },
			{
				name: 'password',
				label: '密码',
				widget: 'PasswordInput',
				style: { width: 360 },
				widgetProps: { length: 12 },
				rules: [{ required: true, message: '请输入或生成密码' }]
			},
			{ name: 'bio', label: '个人简介', widget: Input.TextArea, block: true, widgetProps: { rows: 3 } }
		]
	},
	render: args => (
		<SchemaForm {...args}>
			<Button type='primary' htmlType='submit'>
				校验表单
			</Button>
		</SchemaForm>
	)
}
