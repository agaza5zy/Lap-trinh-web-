from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
s=(root/'database/01_schema.sql').read_text(encoding='utf-8')
s=re.sub(r'^--.*$','',s,flags=re.M)
s=re.sub(r'\bSET XACT_ABORT ON;|BEGIN TRANSACTION;|\bCOMMIT;','',s)
s=s.replace('dbo.','')
s=re.sub(r'\b(bigint|int) IDENTITY PRIMARY KEY\b','INTEGER PRIMARY KEY AUTOINCREMENT',s,flags=re.I)
s=re.sub(r'\b(nvarchar|varchar|char)\((?:\d+|max)\)','TEXT',s,flags=re.I)
s=re.sub(r'COLLATE Latin1_General_100_CI_AS','COLLATE NOCASE',s)
s=re.sub(r'COLLATE Latin1_General_100_BIN2','COLLATE BINARY',s)
s=re.sub(r'\bdecimal\(\d+,\d+\)','NUMERIC',s,flags=re.I)
s=re.sub(r'\bbinary\(\d+\)','BLOB',s,flags=re.I)
s=re.sub(r'\b(?:bigint|int|tinyint|bit)\b','INTEGER',s,flags=re.I)
s=re.sub(r'\b(?:datetime2|date|time|uniqueidentifier)\b','TEXT',s,flags=re.I)
s=s.replace('DEFAULT SYSUTCDATETIME()',"""DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))""")
s=s.replace('DEFAULT NEWID()','').replace('total_amount AS (subtotal-discount_amount) PERSISTED','total_amount NUMERIC GENERATED ALWAYS AS (subtotal-discount_amount) STORED')
s=re.sub(r' INCLUDE\([^)]*\)','',s)
(root/'database/sqlite_schema.sql').write_text('-- Local demo schema, generated from SQL Server design.\n'+s.strip()+'\n',encoding='utf-8')
