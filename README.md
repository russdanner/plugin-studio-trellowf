# Crafter Workflow Plugin for CrafterCMS

Kanban workflow board inside CrafterCMS Studio, backed by MariaDB.

## CrafterCMS 4.x Compatibility

This plugin is modernized for CrafterCMS 4.x and uses the `@craftercms/studio-ui` 4.x SDK.
It is intended for CrafterCMS `4.0` through `4.4`.

## Design documentation

The **`crafter-workflow`** plugin (MariaDB schema, Groovy services, Studio UI) is documented in [docs/README.md](./docs/README.md).

Implemented features include kanban workflows, comments, in-app notifications, tasks, audit log, and Project Tools administration. See [docs/FUNCTIONAL_SPEC.md](./docs/FUNCTIONAL_SPEC.md) for the full capability list.

## Build

```bash
cd src
yarn install
yarn dist
```

Or build packages individually:

```bash
yarn workspace crafterwf-board-components dist
yarn workspace crafterwf-app dist
```

# Installation

Install the plugin via Studio's Plugin Management UI under `Site Tools` > `Plugin Management`.
You will need the following information:
- Trello API Key
- Trello API Token
- The ID of a board to load if no `boardId` is provided in the `Sidebar` widget configuration
- A Studio JWT token for Trello callbacks to Studio

# Generating Keys for Trello

1. Go to the following URL to generate a Trello API Key
https://trello.com/app-key

2. Invoke the following URL to generate a Trello API Token
https://trello.com/1/authorize?expiration=never&name=CrafterCMS&scope=read,write&response_type=token&key={YOUR_KEY}

You may alter `name` and `expiration` parameters as is desired.

# Adding more than one Trello board to a project
You may add as many boards to your `Sidebar` as you like by adding the widget to Studio's UI.xml and specifying the board ID:
```xml
<widget id="org.rd.plugin.crafterwf.openBoardButton">
    <plugin
        id="org.rd.plugin.crafterwf"
        site="{site}"
        type="apps"
        name="crafterwf"
        file="index.js"
    />
    <configuration>
        <title>News Workflow</title> 
        <icon id="@mui/icons-material/CodeRounded"/>
        <boardId>A0ID0HERE0</boardId>
    </configuration>
</widget>
```
# Hooks
Each board will auto register for hooks. You can monitor these here.
Localhost instances and servers which are not reachable by Trello do not get registered.
https://`STUDIOSERVER`/studio/plugin?site=`A_SITEID_HERE`&type=apps&pluginId=org.rd.plugin.crafterwf&name=crafterwf&file=app.js#/hooks

# Screenshots
<img width="1446" alt="craftercms-trello-board-screenshot-1" src="https://user-images.githubusercontent.com/169432/198916799-f081ab78-e6ca-4866-9429-4ac746f415df.png">
