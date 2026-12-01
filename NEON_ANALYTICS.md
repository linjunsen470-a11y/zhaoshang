# 铺位小程序运营统计

在 [Neon 项目控制台](https://console.neon.tech/app/projects/weathered-moon-62258170) 的 SQL Editor 中选择 `main / neondb`，用有读取权限的运营账号运行下方查询。项目 `zhaoshang-analytics` 位于新加坡区，表为 `analytics.events`。

## 指标口径

| 动作 | 计一次的条件 | 可用维度 |
| --- | --- | --- |
| `project_detail_requested` | 未登录员工后台的调用方成功取得公开房源详情。咨询表单也会调用同一接口 | 房源 ID、当时的公开标题 |
| `favorite_added` / `favorite_removed` | 收藏记录实际创建或删除。重复同步按实际变更计数 | 房源 ID；新增时附公开标题 |
| `lead_created` | 小程序咨询在业务库首次创建成功。编辑、幂等重试和之后删除咨询均不改变该历史次数 | 需求类型、可选的关联房源和公开标题 |

详情请求包括公开 API 的调用，无法据此推算去重访客数。开发、体验和正式版使用同一个业务 API，访问同一入口的测试操作也计入。咨询总账和当前收藏状态以业务库为准。

## 建表与写入权限

以下 SQL 由库所有者执行。应用仅需 schema 的 USAGE 和本表的 INSERT 权限；查询用运营账号。库中每行是一条事件，时间取服务器接收或处理成功时的时刻。没有手机号、OpenID、IP 或跨事件的用户标识。

```sql
CREATE SCHEMA IF NOT EXISTS analytics;

CREATE TABLE IF NOT EXISTS analytics.events (
  event_key text PRIMARY KEY,
  occurred_at timestamptz NOT NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'project_detail_requested', 'favorite_added', 'favorite_removed',
    'lead_created'
  )),
  project_id integer CHECK (project_id > 0),
  project_title text,
  lead_type text,
  CHECK ((event_type = 'lead_created') = (lead_type IS NOT NULL)),
  CONSTRAINT events_project_required CHECK (event_type = 'lead_created' OR project_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS events_occurred_at_idx ON analytics.events (occurred_at);
```

在专用数据库中创建普通登录角色 `analytics_writer`，使用随机密码，并向该角色授权：

```sql
GRANT USAGE ON SCHEMA analytics TO analytics_writer;
GRANT INSERT ON analytics.events TO analytics_writer;
```

## 查询

### 近七个自然日的房源表现

包括今天。标题使用该房源最近一次记录的公开标题；尚无标题时显示房源 ID。通用咨询可在下一个查询查看。表中只出现有事件的房源。

```sql
WITH recent AS (
  SELECT *
  FROM analytics.events
  WHERE occurred_at >= ((now() AT TIME ZONE 'Asia/Shanghai')::date - 6)::timestamp
                       AT TIME ZONE 'Asia/Shanghai'
    AND project_id IS NOT NULL
), counts AS (
  SELECT project_id,
         count(*) FILTER (WHERE event_type = 'project_detail_requested') AS detail_requests,
         count(*) FILTER (WHERE event_type = 'favorite_added') AS favorites_added,
         count(*) FILTER (WHERE event_type = 'favorite_removed') AS favorites_removed,
         count(*) FILTER (WHERE event_type = 'lead_created') AS new_leads
  FROM recent GROUP BY project_id
), titles AS (
  SELECT DISTINCT ON (project_id) project_id, project_title
  FROM analytics.events WHERE project_title IS NOT NULL
  ORDER BY project_id, occurred_at DESC, event_key DESC
)
SELECT c.project_id AS "房源ID", t.project_title AS "最近公开标题",
       detail_requests AS "详情请求",
       favorites_added AS "新增收藏", favorites_removed AS "取消收藏", new_leads AS "新增咨询"
FROM counts c LEFT JOIN titles t USING (project_id)
ORDER BY new_leads DESC, detail_requests DESC, c.project_id;
```

### 近三十个自然日的新增咨询

房源 ID 为空表示这笔咨询没有指定房源。

```sql
SELECT (occurred_at AT TIME ZONE 'Asia/Shanghai')::date AS "日期", project_id AS "房源ID",
       lead_type AS "需求类型", count(*) AS "新增咨询"
FROM analytics.events
WHERE event_type = 'lead_created'
  AND occurred_at >= ((now() AT TIME ZONE 'Asia/Shanghai')::date - 29)::timestamp
                     AT TIME ZONE 'Asia/Shanghai'
GROUP BY 1, 2, 3 ORDER BY 1 DESC, 4 DESC;
```

## 接入与上线

- 根目录和腾讯部署目录的 `.env` 使用 `NEON_ANALYTICS_DATABASE_URL` 存放写入角色连接串。Compose 仅向 `payload` 注入该变量。本机运行 `pnpm dev` 时读取 `backend/.env` 中的同名配置。空值关闭统计。业务库继续读取 `DATABASE_URI`。运行隔离测试时将统计连接设为空值或指向专用测试库。
- 后端用 Next.js `after()` 在响应后通过 Neon HTTPS 写入，最长等候 5 秒。任一统计写入失败只记录事件类型；短暂故障可能导致少记。收藏变更和咨询创建使用稳定事件键去重。
- 部署新版后端并配置连接串后开始记录四类事件，无需上传微信小程序。可按事件查询 `min(occurred_at)` 核对开始时间。
