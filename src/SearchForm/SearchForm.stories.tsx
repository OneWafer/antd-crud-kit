import type { Meta, StoryObj } from '@storybook/react-vite'
import { Form } from 'antd'
import { useState } from 'react'
import type { SearchFormProps } from './index'
import { SearchForm } from './index'

interface QueryValues {
	keyword?: string
	status?: string
	owner?: string
	source?: string
}

const fields: SearchFormProps<QueryValues>['fields'] = [
	{ name: 'keyword', label: '关键词', widget: 'Input', widgetProps: { placeholder: '名称/编号', allowClear: true } },
	{
		name: 'status',
		label: '状态',
		widget: 'Select',
		widgetProps: {
			allowClear: true,
			options: [
				{ label: '启用', value: 'on' },
				{ label: '停用', value: 'off' }
			]
		}
	},
	{ name: 'owner', label: '负责人', widget: 'Input', widgetProps: { allowClear: true } },
	{
		name: 'source',
		label: '来源',
		widget: 'Select',
		widgetProps: {
			allowClear: true,
			options: [
				{ label: '手动创建', value: 'manual' },
				{ label: '系统同步', value: 'sync' }
			]
		}
	}
]

const meta = {
	title: '表单/SearchForm',
	component: SearchForm<QueryValues>,
	parameters: {
		docs: {
			description: {
				component:
					'复用 SchemaForm 的 fields 配置生成查询栏；搜索触发 onSearch，重置恢复初始值后触发 onReset。Grid 折叠仅隐藏高级字段，保留注册、值与校验；校验错误自动展开。Flex 自动换行且不折叠。使用时引入 antd-crud-kit/style.css。示例数据为虚构数据。'
			}
		}
	}
} satisfies Meta<typeof SearchForm<QueryValues>>

export default meta

type Story = StoryObj<typeof meta>

export const Basic: Story = {
	name: '查询筛选栏',
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Form } from 'antd'
import { useState } from 'react'
import type { SearchFormProps } from 'antd-crud-kit'
import { SearchForm } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface QueryValues {
  keyword?: string
  status?: string
  owner?: string
  source?: string
}

const fields: SearchFormProps<QueryValues>['fields'] = [
  { name: 'keyword', label: '关键词', widget: 'Input', widgetProps: { placeholder: '名称/编号', allowClear: true } },
  {
    name: 'status',
    label: '状态',
    widget: 'Select',
    widgetProps: {
      allowClear: true,
      options: [
        { label: '启用', value: 'on' },
        { label: '停用', value: 'off' }
      ]
    }
  },
  { name: 'owner', label: '负责人', widget: 'Input', widgetProps: { allowClear: true } },
  {
    name: 'source',
    label: '来源',
    widget: 'Select',
    widgetProps: {
      allowClear: true,
      options: [
        { label: '手动创建', value: 'manual' },
        { label: '系统同步', value: 'sync' }
      ]
    }
  }
]

export default function QueryBar() {
  const [form] = Form.useForm<QueryValues>()
  const [query, setQuery] = useState<QueryValues>()

  return (
    <>
      <SearchForm<QueryValues>
        form={form}
        fields={fields}
        onSearch={setQuery}
        onReset={() => setQuery(form.getFieldsValue())}
      />
      {query && (
        <section aria-label='查询条件'>
          <pre>{JSON.stringify(query, null, 2)}</pre>
        </section>
      )}
    </>
  )
}`
			}
		}
	},
	args: { fields },
	render: args => {
		const [form] = Form.useForm<QueryValues>()
		const [query, setQuery] = useState<QueryValues>()

		return (
			<>
				<SearchForm<QueryValues>
					{...args}
					form={form}
					onSearch={setQuery}
					onReset={() => setQuery(form.getFieldsValue())}
				/>
				{query && (
					<section aria-label='查询条件'>
						<pre>{JSON.stringify(query, null, 2)}</pre>
					</section>
				)}
			</>
		)
	}
}

export const Flex: Story = {
	...Basic,
	name: 'Flex 查询栏（不折叠）',
	args: { fields, display: 'flex' },
	parameters: {
		docs: {
			description: { story: '所有查询字段始终显示，按容器宽度自动换行；搜索与重置行为不变。' },
			source: {
				...Basic.parameters?.docs.source,
				code: Basic.parameters?.docs.source.code.replace('fields={fields}', "fields={fields}\n        display='flex'")
			}
		}
	}
}
