module Invidious::Routes::API::V1::Search
  def self.search(env)
    locale = env.get("preferences").as(Preferences).locale
    preferences = env.get("preferences").as(Preferences)
    region = env.params.query["region"]?

    env.response.content_type = "application/json"

    query = Invidious::Search::Query.new(env.params.query, :regular, region)

    begin
      search_results = query.process
    rescue ex
      return Errors.error_json(400, ex)
    end

    # Filter hidden channels (same logic as the web search route)
    unless preferences.show_hidden_channels
      if hidden_set = preferences.hidden_channels.try &.to_set
        search_results = search_results.reject do |item|
          ucid = if item.responds_to?(:ucid)
                   item.ucid
                 elsif item.is_a?(Hash) || item.is_a?(JSON::Any)
                   item["ucid"]?.try &.to_s || item["authorId"]?.try &.to_s
                 else
                   nil
                 end
          ucid && hidden_set.includes?(ucid)
        end
      end
    end

    JSON.build do |json|
      json.array do
        search_results.each do |item|
          item.to_json(locale, json)
        end
      end
    end
  end

  def self.search_suggestions(env)
    preferences = env.get("preferences").as(Preferences)
    region = env.params.query["region"]? || preferences.region
    classic = env.params.query["classic"]? == "true"

    env.response.content_type = "application/json"

    query = env.params.query["q"]? || ""

    begin
      client = make_client(URI.parse("https://suggestqueries-clients6.youtube.com"), force_youtube_headers: true)
      url = "/complete/search?client=youtube&hl=en&gl=#{region}&q=#{URI.encode_www_form(query)}&gs_ri=youtube&ds=yt"

      response = client.get(url).body
      client.close

      body = JSON.parse(response[19..-2]).as_a
      suggestions = body[1].as_a[0..-2]

      if !classic
        JSON.build do |json|
          json.object do
            json.field "query", body[0].as_s
            json.field "suggestions" do
              json.array do
                suggestions.each do |suggestion|
                  json.string suggestion[0].as_s
                end
              end
            end
          end
        end
      else
        JSON.build do |json|
          json.array do
            json.string body[0].as_s
            json.array do
              suggestions.each do |suggestion|
                json.string suggestion[0].as_s
              end
            end
          end
        end
      end
    rescue ex
      return Errors.error_json(500, ex)
    end
  end

  def self.hashtag(env)
    hashtag = env.params.url["hashtag"]

    page = env.params.query["page"]?.try &.to_i? || 1

    locale = env.get("preferences").as(Preferences).locale
    region = env.params.query["region"]?
    env.response.content_type = "application/json"

    begin
      results = Invidious::Search::Hashtag.fetch_hashtag(hashtag, page, region)
    rescue ex
      return Errors.error_json(400, ex)
    end

    JSON.build do |json|
      json.object do
        json.field "results" do
          json.array do
            results.each do |item|
              item.to_json(locale, json)
            end
          end
        end
      end
    end
  end
end
